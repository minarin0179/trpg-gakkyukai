import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStatementRequest,
  buildThemeRequest,
  classify,
  TIERS,
  BLOCK_THRESHOLD,
  FILTER_THRESHOLD,
  THEME_FILTER_THRESHOLD,
} from "@/lib/moderation-prompt";
import { REMOVAL_CRITERIA, TOPIC_NG } from "@/lib/rules";
import { parseSafeFilter } from "@/lib/safe-filter";

test("問いはルールの数だけ作り、名前で引ける", () => {
  const s = buildStatementRequest({ title: "T" }, "X");
  assert.equal(s.questions.length, REMOVAL_CRITERIA.length + 1); // +テーマと無関係
  const t = buildThemeRequest({ title: "T" });
  assert.equal(t.questions.length, REMOVAL_CRITERIA.length + TOPIC_NG.length);
  // 判定に使う問いが、実際に送る問いに含まれている(rules.ts の並び替えや削除で壊れない)
  for (const kind of ["statement", "theme"] as const) {
    const names = new Set((kind === "statement" ? s : t).questions.map((q) => q.name));
    for (const name of [...Object.keys(TIERS[kind].block), ...Object.keys(TIERS[kind].filter)]) {
      assert.ok(names.has(name), `${kind}: ${name}`);
    }
  }
});

test("ルールの文面と補足がそのまま判定基準に入る", () => {
  const { input } = buildStatementRequest({ title: "T" }, "X");
  for (const c of REMOVAL_CRITERIA) {
    assert.ok(input.includes(c.detail), c.label);
    if ("guidance" in c) assert.ok(input.includes(c.guidance), c.label);
  }
});

test("テーマの説明は空なら入れない", () => {
  assert.ok(buildStatementRequest({ title: "T", description: " " }, "X").input.endsWith("テーマ: T\n投稿された意見: X"));
  assert.ok(
    buildStatementRequest({ title: "T", description: "D" }, "X").input.endsWith(
      "テーマ: T\nテーマの説明: D\n投稿された意見: X",
    ),
  );
  assert.ok(buildThemeRequest({ title: "T", description: "" }).input.endsWith("(タイトルと説明):\nT"));
  assert.ok(buildThemeRequest({ title: "T", description: "D" }).input.endsWith("(タイトルと説明):\nT\nD"));
});

test("classify: 投稿不可が最優先、次にフィルター", () => {
  const block = Object.keys(TIERS.statement.block)[0];
  const filter = Object.keys(TIERS.statement.filter)[0];
  assert.deepEqual(classify("statement", {}), { verdict: "ok", reasons: [] });
  assert.equal(classify("statement", { [filter]: FILTER_THRESHOLD }).verdict, "filter");
  assert.equal(classify("statement", { [filter]: FILTER_THRESHOLD - 0.01 }).verdict, "ok");
  assert.equal(classify("statement", { [block]: BLOCK_THRESHOLD, [filter]: 1 }).verdict, "block");
  // 投稿不可の区分も、しきい値未満ならフィルターにはしない
  assert.equal(classify("statement", { [block]: 0.89 }).verdict, "ok");
});

test("classify: 判定に使わない区分(ネタバレ・スパム・無関係)は無視する", () => {
  const probs = { rule4: 1, rule7: 1, offtopic: 1 };
  assert.equal(classify("statement", probs).verdict, "ok");
  assert.equal(classify("theme", { topic2: 1, topic4: 1 }).verdict, "ok");
  // テーマは「個人を裁く」「作品の断罪」を判定に使わず、攻撃・蔑称も 0.9 以上だけ
  assert.equal(classify("theme", { topic0: 1, topic1: 1 }).verdict, "ok");
  const attack = Object.keys(TIERS.theme.filter)[0];
  assert.equal(classify("theme", { [attack]: 0.89 }).verdict, "ok");
  assert.equal(classify("theme", { [attack]: THEME_FILTER_THRESHOLD }).verdict, "filter");
  assert.equal(classify("theme", { topic3: 0.95 }).verdict, "block");
});

test("parseSafeFilter: 明示的にオフにしたときだけオフ", () => {
  assert.equal(parseSafeFilter(null), true);
  assert.equal(parseSafeFilter("on"), true);
  assert.equal(parseSafeFilter("off"), false);
});

test("mapLimit: 同時実行数を守り、結果は入力の順に返す", async () => {
  const { mapLimit } = await import("../../src/lib/concurrency");
  let running = 0;
  let peak = 0;
  const tasks = Array.from({ length: 10 }, (_, i) => async () => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, 5 + ((i * 7) % 4)));
    running--;
    return i;
  });
  assert.deepEqual(await mapLimit(tasks, 4), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(peak, 4);
});

test("確認票: 署名・期限・問いの一致を確かめる", async () => {
  const { issueTicket, readTicket, jobHash, TICKET_TTL_MS } = await import("../../src/lib/moderation-ticket");
  const theme = { title: "卓の開始時刻は守るべき？", description: "" };
  const h1 = jobHash("statement", buildStatementRequest(theme, "守るべきだ。"));
  const h2 = jobHash("statement", buildStatementRequest(theme, "守るべきだ!"));
  assert.notEqual(h1, h2);
  const v = { verdict: "filter" as const, reasons: ["個人への攻撃"] };
  const t = issueTicket([{ hash: h1, verdict: v }], "k1", 1000);
  assert.deepEqual(readTicket(t, "k1", 2000).get(h1), v);
  assert.equal(readTicket(t, "k1", 2000).get(h2), undefined);
  // 鍵違い・期限切れ・書き換えは使わない
  assert.equal(readTicket(t, "k2", 2000).size, 0);
  assert.equal(readTicket(t, "k1", 1000 + TICKET_TTL_MS + 1).size, 0);
  const [payload, sig] = t.split(".");
  const forged = Buffer.from(
    Buffer.from(payload, "base64url").toString().replace("filter", "ok"),
  ).toString("base64url");
  assert.equal(readTicket(`${forged}.${sig}`, "k1", 2000).size, 0);
  assert.equal(readTicket(null, "k1").size, 0);
  assert.equal(readTicket("garbage", "k1").size, 0);
});
