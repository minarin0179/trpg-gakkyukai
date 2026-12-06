// 投稿の自動チェック(OpenAI Decisions API)。問いの組み立てと判定は moderation-prompt.ts。
//
// 失敗時(鍵が無い・タイムアウト・APIエラー)は null を返し、呼び出し側は投稿を
// 「未判定(pending)」として通す。チェックが止まっても投稿は止めない
// (embedding.ts と同じ fail-open)。未判定のものは日次 cron が判定し直す。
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

async function decide(kind: ModerationKind, body: DecisionsRequest): Promise<Verdict | null> {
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
      return null;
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
    return null;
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

// タグ。意見と同じ問い(テーマの文脈つき)で判定する。タグはセーフフィルターで隠す仕組みを
// 持たないので、呼び出し側は「問題なし」以外を追加させない
export function moderateTag(
  theme: { title: string; description?: string | null },
  tag: string,
): Promise<Verdict | null> {
  return decide("statement", buildStatementRequest(theme, tag));
}

export function moderateTheme(theme: { title: string; description?: string | null }): Promise<Verdict | null> {
  return decide("theme", buildThemeRequest(theme));
}

// DB に保存する形(moderation 列)への変換。判定できなかったものは pending
export function toModerationStatus(v: Verdict | null): "ok" | "filtered" | "pending" {
  if (!v) return "pending";
  return v.verdict === "ok" ? "ok" : "filtered";
}
