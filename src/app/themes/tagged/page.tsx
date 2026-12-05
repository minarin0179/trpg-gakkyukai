import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTagVocabulary, listThemesForTab, tagsExist } from "@/lib/queries";
import { parseTagQuery } from "@/lib/themes-urls";
import { ThemesView } from "../_shared/ThemesView";

// タグ絞り込み。公開 URL は /themes?tag=a,b&tagmode=and で、proxy がここへ rewrite する
// (素の /themes は ISR なので、そちらでクエリを読むと新着一覧まで動的描画になる)。
// タグの組み合わせは事実上無数にあるので ISR に書き込まず、毎回描画する。
// そのぶん一覧クエリの前に安く弾く: 語彙(Runtime Cache 済みで DB を引かない)に無い
// タグがあれば実在を1クエリで確かめ、無ければ 404(語彙は上位のみなので、語彙外の
// 実在タグは通す)。経緯は lib/themes-urls.ts
export const dynamic = "force-dynamic";

type Props = PageProps<"/themes/tagged">;

async function readParams(searchParams: Props["searchParams"]) {
  const { tag, tagmode } = await searchParams;
  return {
    tags: parseTagQuery(typeof tag === "string" ? tag : undefined),
    mode: tagmode === "and" ? ("and" as const) : ("or" as const),
  };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { tags, mode } = await readParams(searchParams);
  const suffix = tags.length >= 2 ? (mode === "and" ? "をすべて含む" : "のいずれかを含む") : "の";
  return { title: `タグ「${tags.join("」「")}」${suffix}テーマ`, robots: { index: false } };
}

export default async function TaggedThemesPage({ searchParams }: Props) {
  const { tags, mode } = await readParams(searchParams);
  if (tags.length === 0) notFound();
  const tagVocabulary = await getTagVocabulary();
  const vocab = new Set(tagVocabulary);
  if (!tags.every((t) => vocab.has(t)) && !(await tagsExist(tags))) notFound();
  const items = await listThemesForTab("fresh", null, 0, undefined, undefined, tags.join(","), mode);
  return (
    <ThemesView
      tab="fresh"
      items={items}
      tagVocabulary={tagVocabulary}
      selectedTags={tags}
      tagMode={mode}
      personalize
    />
  );
}
