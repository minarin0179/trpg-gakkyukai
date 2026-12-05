import type { Metadata } from "next";
import { listThemesForTab } from "@/lib/queries";
import { ThemesView } from "../../../_shared/ThemesView";
import { resolveMultiTags } from "../../../_shared/multi-tag";
import { parseTagParam } from "../../../_shared/tag-param";

// タグ2個以上「すべて含む」。仕組みは ../page.tsx と同じ
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/themes/multi-tag/[tag]/all">): Promise<Metadata> {
  const tags = parseTagParam((await params).tag);
  return {
    title: `タグ「${tags.join("」「")}」をすべて含むテーマ`,
    robots: { index: false },
  };
}

export default async function MultiTagAllThemesPage({ params }: PageProps<"/themes/multi-tag/[tag]/all">) {
  const { tags, tagVocabulary } = await resolveMultiTags((await params).tag, "and");
  const items = await listThemesForTab("fresh", null, 0, undefined, undefined, tags.join(","), "and");
  return (
    <ThemesView
      tab="fresh"
      items={items}
      tagVocabulary={tagVocabulary}
      selectedTags={tags}
      tagMode="and"
      personalize
    />
  );
}
