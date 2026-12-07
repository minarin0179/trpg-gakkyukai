// テーマ提案フォームの「AIで最初の意見を生成」(OpenAI Responses API)。
// 鍵は投稿の自動チェックと同じ OPENAI_API_KEY。失敗時は null を返し、呼び出し側は
// 「生成できなかった」と案内するだけ(テーマの提案そのものは止めない)。
// 生成した意見は下書きとして入力欄に入るだけで、投稿時にはほかの初期意見と同じく自動チェックにかかる。
import { openaiApiKey } from "./env";

// 2026-12 に実際のテーマで比較: gpt-6-luna が立場の散らし方・テーマへの忠実さとも最も安定し、
// 応答は約2秒・1回あたり入力約300/出力約250トークン
export const SEED_MODEL = "gpt-6-luna";
export const SEED_GENERATE_COUNT = 8;
const TIMEOUT_MS = 20_000;

const INSTRUCTIONS = `あなたはTRPGコミュニティの議論プラットフォームの補助AIです。
与えられたテーマ(問い)に対して、議論の種になる「意見」を${SEED_GENERATE_COUNT}個、日本語で生成してください。

ルール:
- すべての意見は、与えられたテーマの問いにそのまま答える内容にする。
  テーマに出てこない別の話題・行為・職業に置き換えない
- 賛成・反対・条件付き・少数派になりそうな視点まで、立場が偏らないよう幅広く散らすこと
- 各意見は一文だけ・60字以内を目安に、簡潔に書く
- 1つの意見に主張は1つだけ。理由や補足を続けて書かない
- 参加者が自分の意見として賛成・反対できる主張を、断定形で書く(「〜だ」「〜すべきだ」など)。
  「私は」「〜と思う」で始めたり締めたりしない
- 意見の本文だけを出力する`;

export function buildSeedInput(theme: { title: string; description?: string | null }): string {
  const d = theme.description?.trim();
  return d ? `テーマ: ${theme.title}\n補足説明: ${d}` : `テーマ: ${theme.title}`;
}

// モデルの出力の後始末(空行・番号・長すぎるものを落とし、件数をそろえる)。純関数(単体テスト用)
export function cleanSeedLines(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const o of raw) {
    if (typeof o !== "string") continue;
    const s = o.replace(/^\s*(?:\d+[.)）、]|[・*●○-])\s*/, "").replace(/\s+/g, " ").trim();
    if (s.length < 5 || s.length > maxLen || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out.slice(0, SEED_GENERATE_COUNT);
}

export async function generateSeeds(
  theme: { title: string; description?: string | null },
  maxLen: number,
): Promise<string[] | null> {
  const key = openaiApiKey();
  if (!key) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: SEED_MODEL,
        instructions: INSTRUCTIONS,
        input: buildSeedInput(theme),
        reasoning: { effort: "low" },
        max_output_tokens: 2000,
        // 出力を「文字列の配列」に固定する(入力に別の指示が書かれていても、短い文の配列の形でしか返らない)
        text: {
          format: {
            type: "json_schema",
            name: "seeds",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["opinions"],
              properties: { opinions: { type: "array", items: { type: "string" } } },
            },
          },
        },
        store: false,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error(`seed generation failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
      return null;
    }
    const data = (await res.json()) as {
      output?: { type?: string; content?: { type?: string; text?: string }[] }[];
    };
    const text = data.output
      ?.find((o) => o.type === "message")
      ?.content?.find((c) => c.type === "output_text")?.text;
    if (!text) {
      console.error("seed generation failed: no output text");
      return null;
    }
    return cleanSeedLines((JSON.parse(text) as { opinions?: unknown }).opinions, maxLen);
  } catch (e) {
    console.error("seed generation failed:", e instanceof Error ? e.message : e);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
