import { notFound, permanentRedirect } from "next/navigation";
import { getTagVocabulary, tagsExist } from "@/lib/queries";
import { tagListUrl, type TagMode } from "@/lib/themes-urls";
import { parseTagParam } from "./tag-param";

// タグ2個以上の一覧(/themes/multi-tag/...、proxy が /themes/tag/<a,b> から rewrite する)の
// 入口の検証。組み合わせは無数にあるので ISR にはせず動的に描画し、そのぶん一覧クエリの
// 前に安く弾く:
//   - タグ1個以下 → 通常のタグページ(ISR)へ
//   - 語彙(Runtime Cache 済みで DB を引かない)に無いタグがある → 実在を1クエリで確かめ、
//     無ければ 404(語彙は上位のみなので、語彙外の実在タグも通す)
export async function resolveMultiTags(raw: string, mode: TagMode): Promise<{
  tags: string[];
  tagVocabulary: string[];
}> {
  const tags = parseTagParam(raw);
  if (tags.length === 0) notFound();
  if (tags.length < 2) permanentRedirect(tagListUrl(tags, mode));
  const tagVocabulary = await getTagVocabulary();
  const vocab = new Set(tagVocabulary);
  if (!tags.every((t) => vocab.has(t)) && !(await tagsExist(tags))) notFound();
  return { tags, tagVocabulary };
}
