import { TAGS_PER_THEME } from "./config";

// テーマ一覧の URL を組み立てる純関数。サーバーコンポーネントと proxy(旧URLの
// リダイレクト・タグ絞り込みの振り分け)の両方から使うので、DB やクライアント部品に
// 依存しないここに置く。
//
// URL の設計(ページがクエリ文字列を読むとページ全体が動的描画になる仕様のため、
// ISR で配る一覧はパスで表す):
//   /themes                     新着(ISR)
//   /themes/active              人気(ISR)
//   /themes?tag=a,b&tagmode=and タグ絞り込み(動的。proxy が /themes/tagged へ rewrite する)
//   /themes/search?q=           検索(動的: 意味検索がリクエスト依存)
//   /themes/unread など         個人タブ(動的: cookie 依存)
//
// タグ絞り込みは組み合わせが事実上無数にあるので ISR に書き込まない。以前はパス
// (/themes/tag/<a,b>)で ISR にしていたが、2026-12 にボットが組み合わせを総当たりし、
// 組み合わせの数だけ描画して関数の CPU と Fast Origin Transfer を使い切った。
// 対策の本体は、サイト内に絞り込み URL へのリンクを置かないこと(TagFilterButton)

export type TagMode = "and" | "or";

// タグの組み合わせを正規の形にする(前後空白除去・重複除去・並べ替え・上限)。
// 並び順違いが別 URL になるとキャッシュ・URL の数が増えるので一つに寄せる。
// 並べ替えはコードポイント順で、実行環境に依存させない
export function canonicalTags(tags: string[]): string[] {
  const uniq = [...new Set(tags.map((t) => t.trim()).filter(Boolean))].sort();
  return uniq.slice(0, TAGS_PER_THEME);
}

// ?tag= の値(カンマ区切り)を正規化したタグ配列にする
export function parseTagQuery(raw: string | null | undefined): string[] {
  return canonicalTags((raw ?? "").slice(0, 200).split(","));
}

export function tagListUrl(tags: string[], mode: TagMode): string {
  const canonical = canonicalTags(tags);
  if (canonical.length === 0) return "/themes";
  const tag = `tag=${encodeURIComponent(canonical.join(","))}`;
  return mode === "and" ? `/themes?${tag}&tagmode=and` : `/themes?${tag}`;
}

// proxy 用: /themes?... へのリクエストをどう扱うか。
//   rewrite:  正規の形のタグ絞り込み → 動的ページ /themes/tagged で描画(URL はそのまま)
//   redirect: それ以外(並び順・重複・余計なパラメータ、旧 ?tab= / ?q=)→ 正規の URL へ 308
// 正規かどうかはデコード後の値で比べる(エンコードの表記揺れでリダイレクトし合わないように)
export function themesQueryAction(params: URLSearchParams): { rewrite: string } | { redirect: string } {
  const tags = parseTagQuery(params.get("tag"));
  if (tags.length === 0) return { redirect: legacyThemesDestination(params) };
  const mode: TagMode = params.get("tagmode") === "and" ? "and" : "or";
  const canonical = tagListUrl(tags, mode);
  const isCanonical =
    [...params.keys()].every((k) => k === "tag" || k === "tagmode") &&
    params.getAll("tag").length === 1 &&
    params.get("tag") === tags.join(",") &&
    params.getAll("tagmode").length === (mode === "and" ? 1 : 0);
  if (!isCanonical) return { redirect: canonical };
  return { rewrite: `/themes/tagged${canonical.slice("/themes".length)}` };
}

// 旧パス式のタグ URL(/themes/tag/<a,b>、/all で「すべて含む」)の行き先。
// 外部リンク・過去の投稿のために、クエリ式の正規 URL へ寄せる
export function legacyTagPathDestination(pathname: string): string {
  const m = /^\/themes\/tag\/([^/]+)(\/all)?\/?$/.exec(pathname);
  if (!m) return "/themes";
  let decoded = m[1];
  try {
    decoded = decodeURIComponent(m[1]);
  } catch {
    // 壊れたパーセントエンコードはそのまま扱う(該当タグなしになるだけ)
  }
  return tagListUrl(parseTagQuery(decoded), m[2] ? "and" : "or");
}

// タグ以外の旧クエリ式 URL(/themes?tab= / ?q=)の行き先。クエリは引き継がず正規の形にする
export function legacyThemesDestination(params: URLSearchParams): string {
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  if (q) return `/themes/search?q=${encodeURIComponent(q)}`;
  const tab = params.get("tab");
  if (tab === "active" || tab === "unread" || tab === "mine" || tab === "proposed") {
    return `/themes/${tab}`;
  }
  return "/themes";
}
