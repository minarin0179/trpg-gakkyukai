// 投稿の自動チェック(OpenAI Decisions API)。問いの組み立てと判定は moderation-prompt.ts。
//
// 失敗時(鍵が無い・タイムアウト・APIエラー)は1回だけ再試行し、それでも駄目なら null を返す。
// 投稿の呼び出し側は null なら投稿を断る(fail-closed)。判定できないまま公開すると、
// API の上限をわざと踏ませて判定を飛ばせてしまうため。
// 「未判定(pending)」は導入前の投稿にだけ残り、日次 cron が判定する。
import { createHash } from "node:crypto";
import { getCache } from "@vercel/functions";
import { mapLimit } from "./concurrency";
import { openaiApiKey } from "./env";
import {
  buildStatementRequest,
  buildThemeRequest,
  classify,
  type DecisionsRequest,
  type ModerationKind,
  type Verdict,
} from "./moderation-prompt";

export type { Verdict };

// 実測の応答時間は p50 0.25秒 / p95 0.35秒(2026-12)。投稿の待ち時間を延ばしすぎない上限
const TIMEOUT_MS = 8_000;

// 1件の投稿で判定する文(テーマ・最初の意見・タグ)を同時に送る数の上限。
// 一度に十数件を送ると組織の TPM 上限に当たりやすいため
export const MODERATION_CONCURRENCY = 4;

// 再試行するのは一時的な失敗(429・5xx・タイムアウト・通信エラー)だけ
const RETRY_DELAY_MS = 800;

async function decide(kind: ModerationKind, body: DecisionsRequest): Promise<Verdict | null> {
  const first = await decideOnce(kind, body);
  if (first !== "retry") return first;
  await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
  const second = await decideOnce(kind, body);
  return second === "retry" ? null : second;
}

async function decideOnce(kind: ModerationKind, body: DecisionsRequest): Promise<Verdict | null | "retry"> {
  const key = openaiApiKey();
  if (!key) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("https://api.openai.com/v1/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      // 本文には投稿内容が含まれ得ないが、念のため状態コードと先頭だけを残す
      console.error(`moderation failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
      return res.status === 429 || res.status >= 500 ? "retry" : null;
    }
    const data = (await res.json()) as { answers?: { name?: unknown; probability?: unknown }[] };
    if (!Array.isArray(data.answers) || data.answers.length !== body.questions.length) {
      console.error("moderation failed: unexpected response shape");
      return null;
    }
    const probs: Record<string, number> = {};
    for (const a of data.answers) {
      if (typeof a.name === "string" && typeof a.probability === "number") probs[a.name] = a.probability;
    }
    return classify(kind, probs);
  } catch (e) {
    console.error("moderation failed:", e instanceof Error ? e.message : e);
    return "retry";
  } finally {
    clearTimeout(timeout);
  }
}

export function moderateStatement(
  theme: { title: string; description?: string | null },
  text: string,
): Promise<Verdict | null> {
  return decide("statement", buildStatementRequest(theme, text));
}

export function moderateTheme(theme: { title: string; description?: string | null }): Promise<Verdict | null> {
  return decide("theme", buildThemeRequest(theme));
}

// 複数の判定を、同時に送る数を絞って実行する(結果は入力と同じ順)
export function moderateAll<T>(tasks: (() => Promise<T>)[]): Promise<T[]> {
  return mapLimit(tasks, MODERATION_CONCURRENCY);
}

// ---- 投稿時の判定(判定結果の一時保存つき) ----
// 投稿は「投稿する」(チェック)→ 確認画面 →「公開する」(投稿)の2段階。投稿時もサーバーで
// 判定し直すが(クライアントが返す判定は信用しない)、同じ文面をもう一度 API に問い合わせないよう、
// チェック時の判定結果をサーバー側(Runtime Cache)に1時間預かる。鍵は API に送る問いそのもの
// (モデル・ルール文面・テーマの文脈・本文)のハッシュなので、文面を1文字でも変えれば別の鍵になり、
// ルールやモデルを変えれば古い結果は使われない。キャッシュはリージョンごと・ベストエフォートなので、
// 見つからなければ判定し直すだけ(結果は同じ。費用が増えるだけで安全側)
export type ModerationJob = { kind: ModerationKind; body: DecisionsRequest };

export function themeJob(theme: { title: string; description?: string | null }): ModerationJob {
  return { kind: "theme", body: buildThemeRequest(theme) };
}
// 意見とタグは同じ問い(テーマの文脈つき)で判定する
export function statementJob(
  theme: { title: string; description?: string | null },
  text: string,
): ModerationJob {
  return { kind: "statement", body: buildStatementRequest(theme, text) };
}

const VERDICT_CACHE_NAMESPACE = "moderation";
const VERDICT_CACHE_TTL_SEC = 60 * 60;

export function verdictCacheKey(job: ModerationJob): string {
  return createHash("sha256").update(`${job.kind}\n${JSON.stringify(job.body)}`).digest("hex");
}

async function cachedVerdict(job: ModerationJob): Promise<Verdict | null> {
  try {
    const v = await getCache({ namespace: VERDICT_CACHE_NAMESPACE }).get(verdictCacheKey(job));
    return v && typeof v === "object" && "verdict" in v ? (v as Verdict) : null;
  } catch {
    return null;
  }
}

async function storeVerdict(job: ModerationJob, v: Verdict): Promise<void> {
  try {
    await getCache({ namespace: VERDICT_CACHE_NAMESPACE }).set(verdictCacheKey(job), v, {
      ttl: VERDICT_CACHE_TTL_SEC,
    });
  } catch {
    // 預けられなければ、投稿時に判定し直すだけ
  }
}

// 投稿時の判定。預かった結果が無いものだけを API に問い合わせる。
// charge は問い合わせる件数を受け取り、回線ごとの上限(moderation_check)を数える。
// 上限を超えたら "rate_limited"。判定できなかったものは null(呼び出し側は投稿を断る)
export async function moderateForPost(
  jobs: ModerationJob[],
  charge: (calls: number) => Promise<boolean>,
): Promise<(Verdict | null)[] | "rate_limited"> {
  const results: (Verdict | null)[] = await Promise.all(jobs.map(cachedVerdict));
  const misses = results.flatMap((v, i) => (v ? [] : [i]));
  if (misses.length === 0) return results;
  if (!(await charge(misses.length))) return "rate_limited";
  const fresh = await moderateAll(misses.map((i) => () => decide(jobs[i].kind, jobs[i].body)));
  await Promise.all(
    misses.map((i, k) => {
      results[i] = fresh[k];
      return fresh[k] ? storeVerdict(jobs[i], fresh[k]!) : undefined;
    }),
  );
  return results;
}

// 判定できなかったときに投稿者へ返す文言
export const MODERATION_UNAVAILABLE =
  "自動チェックに失敗しました。少し待ってからもう一度試してください";

// DB に保存する形(moderation 列)への変換。判定できなかったものは pending(投稿時は判定できなければ断るので、導入前の投稿だけが該当する)
export function toModerationStatus(v: Verdict | null): "ok" | "filtered" | "pending" {
  if (!v) return "pending";
  return v.verdict === "ok" ? "ok" : "filtered";
}
