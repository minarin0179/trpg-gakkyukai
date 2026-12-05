import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTagVocabulary, listThemesForTab } from "@/lib/queries";
import { ThemesView } from "../../_shared/ThemesView";
import { parseTagParam } from "../../_shared/tag-param";

// タグ1個の絞り込み。語彙の数で頭打ちなので URL ごとに ISR(同じ URL は30分に1回しか
// 描画されない。間隔の理由は ../../page.tsx)。
// タグ2個以上(カンマ区切り)の URL も公開 URL としてはここだが、組み合わせが無数にあり
// ボットの総当たりで ISR 書き込み・CPU を使い切ったため、proxy が ISR を使わない
// /themes/multi-tag へ rewrite する(src/proxy.ts)。
export const revalidate = 1800;

// 動的セグメントをランタイムで ISR キャッシュするには generateStaticParams が必須
// (空配列=ビルド時は生成せず、アクセスされた組み合わせだけをその場でキャッシュする)
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/themes/tag/[tag]">): Promise<Metadata> {
  const tags = parseTagParam((await params).tag);
  return { title: tags.length ? `タグ「${tags.join("」「")}」のテーマ` : "テーマ一覧" };
}

export default async function TagThemesPage({ params }: PageProps<"/themes/tag/[tag]">) {
  const tags = parseTagParam((await params).tag);
  // タグ2個以上は proxy が動的ページ(/themes/multi-tag)へ rewrite するのでここには来ない。
  // proxy を経ずに来た場合も、組み合わせを ISR に書き込まないよう DB を引かずに 404 にする
  if (tags.length !== 1) notFound();
  const [tagVocabulary, items] = await Promise.all([
    getTagVocabulary(),
    listThemesForTab("fresh", null, 0, undefined, undefined, tags.join(","), "or"),
  ]);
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
