import { canonicalTags, parseTagSegment } from "@/lib/themes-urls";

// /themes/tag/[tag] と /themes/multi-tag/[tag] のパラメータ(カンマ区切り、
// URL エンコード済み)を正規化したタグ配列にする。proxy が正規の形へリダイレクト
// 済みなので通常は並び替えても変わらないが、proxy を通らない経路でも同じ解釈にする。
// page.tsx は決まった名前以外を export できないので、タグページで共有するここに置く
export function parseTagParam(raw: string): string[] {
  return canonicalTags(parseTagSegment(raw));
}
