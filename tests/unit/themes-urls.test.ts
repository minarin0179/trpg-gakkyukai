import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canonicalTags,
  legacyTagPathDestination,
  tagListUrl,
  themesQueryAction,
} from "../../src/lib/themes-urls";

const act = (qs: string) => themesQueryAction(new URLSearchParams(qs));

test("canonicalTags: 空白除去・重複除去・並べ替え・上限8個", () => {
  assert.deepEqual(canonicalTags([" b", "a", "b", "", " "]), ["a", "b"]);
  assert.deepEqual(canonicalTags(["j", "i", "h", "g", "f", "e", "d", "c", "b", "a"]), ["a", "b", "c", "d", "e", "f", "g", "h"]);
});

test("tagListUrl: タグ0個は新着、クエリ式、並び順違いは同じ URL", () => {
  assert.equal(tagListUrl([], "and"), "/themes");
  assert.equal(tagListUrl(["シナリオ"], "or"), "/themes?tag=%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA");
  assert.equal(tagListUrl(["b", "a", "a"], "and"), "/themes?tag=a%2Cb&tagmode=and");
});

test("themesQueryAction: 正規の形は /themes/tagged へ rewrite(表記揺れはそのまま受ける)", () => {
  assert.deepEqual(act("tag=a%2Cb"), { rewrite: "/themes/tagged?tag=a%2Cb" });
  assert.deepEqual(act("tag=a,b&tagmode=and"), { rewrite: "/themes/tagged?tag=a%2Cb&tagmode=and" });
  assert.deepEqual(act("tag=%E3%82%B7"), { rewrite: "/themes/tagged?tag=%E3%82%B7" });
});

test("themesQueryAction: 並び順・重複・空白・余計なパラメータは正規 URL へ", () => {
  assert.deepEqual(act("tag=b,a"), { redirect: "/themes?tag=a%2Cb" });
  assert.deepEqual(act("tag=a,a"), { redirect: "/themes?tag=a" });
  assert.deepEqual(act("tag=a,%20b,"), { redirect: "/themes?tag=a%2Cb" });
  assert.deepEqual(act("tag=a&tagmode=or"), { redirect: "/themes?tag=a" });
  assert.deepEqual(act("tag=a&tagmode=and&tagmode=and"), { redirect: "/themes?tag=a&tagmode=and" });
  assert.deepEqual(act("tag=a&tab=active"), { redirect: "/themes?tag=a" });
  assert.deepEqual(act("tag=a&tag=b"), { redirect: "/themes?tag=a" });
});

test("themesQueryAction: タグが空なら旧クエリ式の行き先(検索語 > タブ > 新着)", () => {
  assert.deepEqual(act("tag=+,+"), { redirect: "/themes" });
  assert.deepEqual(act("tab=active"), { redirect: "/themes/active" });
  assert.deepEqual(act("tab=unread"), { redirect: "/themes/unread" });
  assert.deepEqual(act("tab=mine"), { redirect: "/themes/mine" });
  assert.deepEqual(act("tab=proposed"), { redirect: "/themes/proposed" });
  assert.deepEqual(act("tab=bogus"), { redirect: "/themes" });
  assert.deepEqual(act("q=%E3%82%BD%E3%83%BC%E3%83%89&tab=active"), { redirect: "/themes/search?q=%E3%82%BD%E3%83%BC%E3%83%89" });
  assert.deepEqual(act("q=%20%20"), { redirect: "/themes" });
});

test("legacyTagPathDestination: 旧パス式はクエリ式の正規 URL へ", () => {
  assert.equal(legacyTagPathDestination("/themes/tag/b%2Ca"), "/themes?tag=a%2Cb");
  assert.equal(legacyTagPathDestination("/themes/tag/a,b/all"), "/themes?tag=a%2Cb&tagmode=and");
  assert.equal(legacyTagPathDestination("/themes/tag/%E3%82%B7"), "/themes?tag=%E3%82%B7");
  assert.equal(legacyTagPathDestination("/themes/tag/%2C"), "/themes");
  assert.equal(legacyTagPathDestination("/themes/tag/a/b/c"), "/themes");
});
