import type { Metadata } from "next";
import { listThemesForTab } from "@/lib/queries";
import { ThemesView } from "../../_shared/ThemesView";
import { resolveMultiTags } from "../../_shared/multi-tag";
import { parseTagParam } from "../../_shared/tag-param";

// タグ2個以上「いずれかを含む」。公開 URL は /themes/tag/<a,b> で、proxy がここへ rewrite する。
// 組み合わせが無数にあるため ISR に書き込まない(動的描画)。経緯は src/proxy.ts
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/themes/multi-tag/[tag]">): Promise<Metadata> {
  const tags = parseTagParam((await params).tag);
  return {
    title: `タグ「${tags.join("」「")}」のいずれかを含むテーマ`,
    robots: { index: false },
  };
}

export default async function MultiTagThemesPage({ params }: PageProps<"/themes/multi-tag/[tag]">) {
  const { tags, tagVocabulary } = await resolveMultiTags((await params).tag, "or");
  const items = await listThemesForTab("fresh", null, 0, undefined, undefined, tags.join(","), "or");
  return (
    <ThemesView
      tab="fresh"
      items={items}
      tagVocabulary={tagVocabulary}
      selectedTags={tags}
      tagMode="or"
      personalize
    />
  );
}
