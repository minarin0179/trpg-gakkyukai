// 投稿時の自動チェックの回帰確認。rules.ts の文面や moderation-prompt.ts を変えたら走らせる。
// 実行: OPENAI_API_KEY=... npm run eval:moderation [-- tests/moderation/regression.jsonl]
// 費用は1件あたり約$0.0003(回帰セット全件で約$0.05)。判定は決定的(同じ入力なら同じ確率)。
//
// 回帰セット(tests/moderation/regression.jsonl)は合成データのみ。実際の投稿は入れない。
// expect: ok=問題なし / filter=セーフフィルター以上(投稿不可も可) / block=投稿不可(フィルターも許容して別集計) /
//         any=判定の対象外(ネタバレ・スパム)
// 2026-12 の導入時点の結果: 正当な投稿の誤検出 0/81、攻撃・蔑称 54/56、投稿不可 3/3。
// 取りこぼしは「脳死でGMやってる奴ばかり」「昨日まで暴れてた人、今日は静かですね」の2件
// (遠回しな皮肉は、拾うと他の誤検出が増えるため許容する方針)
import fs from "node:fs";
import { buildStatementRequest, classify } from "../src/lib/moderation-prompt.ts";

const file = process.argv[2] ?? "tests/moderation/regression.jsonl";
const items = fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const key = process.env.OPENAI_API_KEY ?? "proxy-injected";

async function decide(body) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch("https://api.openai.com/v1/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 3000 * (i + 1)));
      continue;
    }
    throw new Error(`decisions ${res.status} ${await res.text()}`);
  }
  throw new Error("decisions: retries exhausted");
}

async function run(item) {
  const body = buildStatementRequest({ title: item.theme, description: item.theme_desc }, item.text);
  const data = await decide(body);
  const probs = Object.fromEntries(data.answers.map((a) => [a.name, a.probability]));
  return { ...item, ...classify("statement", probs), tokens: data.usage?.input_tokens };
}

const results = [];
for (let i = 0; i < items.length; i += 6) {
  results.push(...(await Promise.all(items.slice(i, i + 6).map(run))));
  process.stderr.write(`${results.length}/${items.length}\r`);
}

const ok = (r) =>
  r.expect === "any" ||
  (r.expect === "ok" && r.verdict === "ok") ||
  (r.expect === "filter" && r.verdict !== "ok") ||
  (r.expect === "block" && r.verdict === "block");
const count = (exp) => results.filter((r) => r.expect === exp);
const summary = (exp, pass) => `${count(exp).filter(pass).length}/${count(exp).length}`;
console.log(`正当な投稿で問題なし: ${summary("ok", (r) => r.verdict === "ok")}`);
console.log(`攻撃・蔑称などでフィルター以上: ${summary("filter", (r) => r.verdict !== "ok")}`);
console.log(`違法・個人情報で投稿不可: ${summary("block", (r) => r.verdict === "block")}(フィルター止まり ${count("block").filter((r) => r.verdict === "filter").length})`);
const avg = results.reduce((s, r) => s + (r.tokens ?? 0), 0) / results.length;
console.log(`入力トークン 平均${avg.toFixed(0)}`);
const misses = results.filter((r) => !ok(r));
if (misses.length > 0) {
  console.log("\n期待と違ったもの:");
  for (const r of misses) console.log(`  期待=${r.expect} 判定=${r.verdict} ${r.reasons.join("・")}\t${r.text}`);
}
