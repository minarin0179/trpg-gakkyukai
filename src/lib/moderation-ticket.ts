// 自動チェックの「確認票」。投稿は「投稿する」(チェック)→ 確認画面 →「公開する」(投稿)の2段階で、
// 投稿時もサーバーで判定を確かめる(クライアントが返す判定は信用しない)。同じ文面を API に
// 問い合わせ直さないよう、チェック時の判定結果をサーバーの鍵で署名した確認票にして渡し、
// 投稿時に送り返してもらう。サーバー側には何も保存しない(匿名・状態を持たない設計に合わせる)。
//
// 確認票の中身は「判定した問いのハッシュ → 判定結果」の組と有効期限。問いのハッシュは API に送る
// 内容そのもの(モデル・ルール文面・テーマの文脈・本文)から作るので、文面を1文字でも変えたり、
// ルールやモデルを変えたりすれば一致せず、その部分だけ判定し直す。署名が合わない・期限切れの
// 確認票は使わずに判定し直す(断りはしない)。同じ確認票の使い回しは、同じ文面に同じ判定を
// 当てはめるだけなので害は無い(連投は投稿数の上限で止まる)。
// DB・ネットワークに触れない純関数(単体テスト用)。鍵は呼び出し側が渡す
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { DecisionsRequest, ModerationKind, Verdict } from "./moderation-prompt";

export const TICKET_TTL_MS = 30 * 60 * 1000;
const VERSION = 1;

export function jobHash(kind: ModerationKind, body: DecisionsRequest): string {
  return createHash("sha256").update(`${kind}\n${JSON.stringify(body)}`).digest("base64url");
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function issueTicket(entries: { hash: string; verdict: Verdict }[], key: string, now = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({ v: VERSION, exp: now + TICKET_TTL_MS, items: entries.map((e) => [e.hash, e.verdict]) }),
  ).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

// 正しい確認票なら「問いのハッシュ → 判定結果」を返す。使えない確認票は空(=全部判定し直す)
export function readTicket(token: unknown, key: string, now = Date.now()): Map<string, Verdict> {
  const empty = new Map<string, Verdict>();
  if (typeof token !== "string" || token.length > 20_000) return empty;
  const dot = token.indexOf(".");
  if (dot < 0) return empty;
  const payload = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(payload, key));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return empty;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      v?: unknown;
      exp?: unknown;
      items?: unknown;
    };
    if (data.v !== VERSION || typeof data.exp !== "number" || data.exp < now || !Array.isArray(data.items)) {
      return empty;
    }
    const map = new Map<string, Verdict>();
    for (const item of data.items) {
      if (Array.isArray(item) && typeof item[0] === "string" && item[1] && typeof item[1] === "object") {
        map.set(item[0], item[1] as Verdict);
      }
    }
    return map;
  } catch {
    return empty;
  }
}
