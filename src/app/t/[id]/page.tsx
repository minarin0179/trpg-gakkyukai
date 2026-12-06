import type { Metadata } from "next";
import { ThemePageView, themePageMetadata } from "./_view";

// テーマページはエッジキャッシュ可能にして Origin Transfer を大幅削減する。
// 共有部分(タイトル・意見・マップ・合意)だけをここで描画し、cookie依存の個人化
// (自分の投票・マップ上の自分の位置)はクライアントから /api/t/[id]/me で取得する。
// 時間ベースの再生成は30分と長めだが、内容が変わるイベントは全て即時無効化される:
// - 意見の投稿: createStatementAction が revalidatePath
// - マップの更新: recomputeTheme 成功時に revalidatePath
// - 削除対応: admin の removeContentAction が revalidatePath
// 唯一遅れるのは投票数・参加人数で、これはクライアントが /api/t/[id]/stats
// (CDN 60秒キャッシュ)から取得して補う。
export const revalidate = 1800;

// 動的セグメント([id])をランタイムでISRキャッシュするには generateStaticParams が必須。
// 空配列=ビルド時は生成せず、アクセスされたテーマだけをその場でISRキャッシュする
// (これが無いと revalidate は無視され毎回オリジン描画=Fast Origin Transferを浪費する)。
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/t/[id]">): Promise<Metadata> {
  const { id } = await params;
  return themePageMetadata(id);
}

// セーフフィルターがオンの人(既定)向けの版。オフの人は cookie によって
// /sf-off/t/[id] の版へ振り分けられる(URL は /t/[id] のまま)
export default async function ThemePage({ params }: PageProps<"/t/[id]">) {
  const { id } = await params;
  return <ThemePageView id={id} safeFilter />;
}
