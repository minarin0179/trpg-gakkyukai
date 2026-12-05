import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canonicalTags,
  isCrawlableTagList,
  legacyThemesDestination,
  tagListUrl,
  tagPathAction,
} from "../../src/lib/themes-urls";

const dest = (qs: string) => legacyThemesDestination(new URLSearchParams(qs));

test("tagListUrl: タグ0個は新着、ORはカンマ連結、ANDは /all", () => {
  assert.equal(tagListUrl([], "and"), "/themes");
  assert.equal(tagListUrl(["シナリオ"], "or"), "/themes/tag/%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA");
  assert.equal(tagListUrl(["a", "b"], "and"), "/themes/tag/a%2Cb/all");
});

test("旧URL: タブ", () => {
  assert.equal(dest("tab=active"), "/themes/active");
  assert.equal(dest("tab=unread"), "/themes/unread");
  assert.equal(dest("tab=mine"), "/themes/mine");
  assert.equal(dest("tab=proposed"), "/themes/proposed");
  assert.equal(dest("tab=fresh"), "/themes");
  assert.equal(dest("tab=bogus"), "/themes");
});

test("旧URL: タグはタブより優先、tagmode=and は /all、空は新着", () => {
  assert.equal(dest("tag=a,b&tagmode=and&tab=active"), "/themes/tag/a%2Cb/all");
  assert.equal(dest("tag=a,b&tagmode=or"), "/themes/tag/a%2Cb");
  assert.equal(dest("tag=%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA"), "/themes/tag/%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA");
  assert.equal(dest("tag=&tagmode=and"), "/themes");
  assert.equal(dest("tag=+,+"), "/themes");
});

test("旧URL: 検索語はタブより優先、空白のみは新着", () => {
  assert.equal(dest("q=%E3%82%BD%E3%83%BC%E3%83%89&tab=active"), "/themes/search?q=%E3%82%BD%E3%83%BC%E3%83%89");
  assert.equal(dest("q=%20%20"), "/themes");
});

test("canonicalTags: 空白除去・重複除去・並べ替え・上限8個", () => {
  assert.deepEqual(canonicalTags([" b", "a", "b", "", " "]), ["a", "b"]);
  assert.deepEqual(canonicalTags(["j", "i", "h", "g", "f", "e", "d", "c", "b", "a"]), ["a", "b", "c", "d", "e", "f", "g", "h"]);
});

test("tagListUrl: 並び順が違っても同じ URL になる", () => {
  assert.equal(tagListUrl(["b", "a", "a"], "or"), "/themes/tag/a%2Cb");
});

test("isCrawlableTagList: タグ1個以下だけリンクにしてよい", () => {
  assert.equal(isCrawlableTagList([]), true);
  assert.equal(isCrawlableTagList(["a"]), true);
  assert.equal(isCrawlableTagList(["a", "a"]), true);
  assert.equal(isCrawlableTagList(["a", "b"]), false);
});

test("tagPathAction: タグ1個・対象外のパスはそのまま", () => {
  assert.equal(tagPathAction("/themes/tag/a"), null);
  assert.equal(tagPathAction("/themes/tag/%E3%82%B7/all"), null);
  assert.equal(tagPathAction("/themes"), null);
  assert.equal(tagPathAction("/themes/tag/%2C"), null);
});

test("tagPathAction: タグ2個以上の正規 URL は動的ページへ rewrite", () => {
  assert.deepEqual(tagPathAction("/themes/tag/a%2Cb"), { rewrite: "/themes/multi-tag/a%2Cb" });
  assert.deepEqual(tagPathAction("/themes/tag/a%2Cb/all"), { rewrite: "/themes/multi-tag/a%2Cb/all" });
  // エンコードの表記揺れ(小文字 %2c・生のカンマ)はリダイレクトせずに受ける(ループ防止)
  assert.deepEqual(tagPathAction("/themes/tag/a%2cb"), { rewrite: "/themes/multi-tag/a%2Cb" });
  assert.deepEqual(tagPathAction("/themes/tag/a,b"), { rewrite: "/themes/multi-tag/a%2Cb" });
});

test("tagPathAction: 並び順・重複・空白が正規でなければ正規 URL へ", () => {
  assert.deepEqual(tagPathAction("/themes/tag/b%2Ca"), { redirect: "/themes/tag/a%2Cb" });
  assert.deepEqual(tagPathAction("/themes/tag/b%2Ca/all"), { redirect: "/themes/tag/a%2Cb/all" });
  assert.deepEqual(tagPathAction("/themes/tag/a%2Ca"), { redirect: "/themes/tag/a" });
  assert.deepEqual(tagPathAction("/themes/tag/a%2C%20b%2C"), { redirect: "/themes/tag/a%2Cb" });
});

test("旧URL: タグは正規の並びにする", () => {
  assert.equal(dest("tag=b,a,b"), "/themes/tag/a%2Cb");
});
