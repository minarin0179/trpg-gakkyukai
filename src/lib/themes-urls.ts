import { TAGS_PER_THEME } from "./config";

// テーマ一覧の URL を組み立てる純関数。サーバーコンポーネントと proxy(旧URLの
// リダイレクト)の両方から使うので、DB やクライアント部品に依存しないここに置く。
//
// URL の設計(クエリ文字列を読むとページ全体が動的描画になる仕様のため、
// 共有できる一覧はすべてパスで表す):
//   /themes                 新着(ISR)
//   /themes/active          人気(ISR)
//   /themes/tag/<a>         タグ1個(ISR。語彙は有限なので URL も有限)
//   /themes/tag/<a>/all     同上(「すべて含む」。1個では意味は同じだが既存 URL として受ける)
//   /themes/tag/<a,b>       タグ2個以上「いずれかを含む」(動的。proxy が下へ rewrite する)
//   /themes/tag/<a,b>/all   タグ2個以上「すべて含む」(同上)
//   /themes/multi-tag/...   ↑の rewrite 先(内部用。ISR に書き込まない)
//   /themes/search?q=       検索(動的: 意味検索がリクエスト依存)
//   /themes/unread など     個人タブ(動的: cookie 依存)

export type TagMode = "and" | "or";

// タグの組み合わせを正規の形にする(前後空白除去・重複除去・並べ替え・上限)。
// 同じ組み合わせが並び順違いで別 URL になると、ボットに無数の URL を作られるうえ
// キャッシュも分散する。並べ替えはコードポイント順で、実行環境に依存させない
export function canonicalTags(tags: string[]): string[] {
  const uniq = [...new Set(tags.map((t) => t.trim()).filter(Boolean))].sort();
  return uniq.slice(0, TAGS_PER_THEME);
}

// /themes/tag/[tag] のパス要素(カンマ区切り、URL エンコード済み)をタグ配列にする。
// 正規化はしない(元の並びのまま)。正規の形かどうかの判定は呼び出し側で行う
export function parseTagSegment(raw: string): string[] {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // 壊れたパーセントエンコードはそのまま扱う(該当タグなしになるだけ)
  }
  return decoded
    .slice(0, 200)
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, TAGS_PER_THEME);
}

export function tagListUrl(tags: string[], mode: TagMode): string {
  const canonical = canonicalTags(tags);
  if (canonical.length === 0) return "/themes";
  const joined = encodeURIComponent(canonical.join(","));
  return mode === "and" ? `/themes/tag/${joined}/all` : `/themes/tag/${joined}`;
}

// タグ2個以上の一覧はクローラーにリンクとして見せない(組み合わせが爆発するため)。
// 1個以下なら語彙の数で頭打ちなので通常のリンクでよい
export function isCrawlableTagList(tags: string[]): boolean {
  return canonicalTags(tags).length <= 1;
}

// proxy 用: /themes/tag/<タグ群>(/all) へのリクエストをどう扱うか。
//   redirect: 正規の形(並び順・重複・空白)でない → 正規 URL へ 308
//   rewrite:  タグ2個以上 → 動的ページ /themes/multi-tag/... で描画(ISR に書き込まない)
//   null:     タグ1個(ISR ページ)・該当しないパス → そのまま
// 比較はデコード後の文字列で行う(エンコードの表記揺れ、例えば %2c と %2C で
// リダイレクトし合わないように)
export function tagPathAction(
  pathname: string,
): { redirect: string } | { rewrite: string } | null {
  const m = /^\/themes\/tag\/([^/]+)(\/all)?\/?$/.exec(pathname);
  if (!m) return null;
  const mode: TagMode = m[2] ? "and" : "or";
  const tags = parseTagSegment(m[1]);
  const canonical = canonicalTags(tags);
  if (canonical.length === 0) return null; // ページ側で 404
  const target = tagListUrl(canonical, mode);
  if (safeDecode(pathname) !== safeDecode(target)) return { redirect: target };
  if (canonical.length < 2) return null;
  const joined = encodeURIComponent(canonical.join(","));
  return { rewrite: mode === "and" ? `/themes/multi-tag/${joined}/all` : `/themes/multi-tag/${joined}` };
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

// ISR 化前のクエリ式 URL(/themes?tab= / ?tag=&tagmode= / ?q=)の行き先。
// 旧ページと同じ優先順位(タグ > 検索語 > タブ)。クエリは引き継がず、常に正規の形にする。
// タグの解釈は lib/queries の parseTagFilter と同じ規則(カンマ区切り・上限あり)だが、
// proxy のバンドルに DB コードを入れないためここで独立に書く
export function legacyThemesDestination(params: URLSearchParams): string {
  const tags = canonicalTags((params.get("tag") ?? "").slice(0, 200).split(","));
  if (tags.length > 0) return tagListUrl(tags, params.get("tagmode") === "and" ? "and" : "or");
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  if (q) return `/themes/search?q=${encodeURIComponent(q)}`;
  const tab = params.get("tab");
  if (tab === "active" || tab === "unread" || tab === "mine" || tab === "proposed") {
    return `/themes/${tab}`;
  }
  return "/themes";
}
