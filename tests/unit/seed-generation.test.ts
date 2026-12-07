import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSeedInput, cleanSeedLines, SEED_GENERATE_COUNT } from "../../src/lib/seed-generation";

test("cleanSeedLines: 番号・空白を落とし、短すぎ・長すぎ・重複を除く", () => {
  const out = cleanSeedLines(
    ["1. 飲酒はアリだ。", "・飲酒はナシだ。", "短い", "あ".repeat(141), "飲酒はアリだ。", 3, "  卓ごとに決めるべきだ。  ", "7版のほうが遊びやすい。"],
    140,
  );
  assert.deepEqual(out, ["飲酒はアリだ。", "飲酒はナシだ。", "卓ごとに決めるべきだ。", "7版のほうが遊びやすい。"]);
});

test("cleanSeedLines: 配列以外は空、件数は上限まで", () => {
  assert.deepEqual(cleanSeedLines("x", 140), []);
  const many = Array.from({ length: 20 }, (_, i) => `意見その${i}はこうだ。`);
  assert.equal(cleanSeedLines(many, 140).length, SEED_GENERATE_COUNT);
});

test("buildSeedInput: 説明があるときだけ補足を付ける", () => {
  assert.equal(buildSeedInput({ title: "T" }), "テーマ: T");
  assert.equal(buildSeedInput({ title: "T", description: " D " }), "テーマ: T\n補足説明: D");
});
