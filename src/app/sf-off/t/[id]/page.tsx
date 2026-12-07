import type { Metadata } from "next";
import { ThemePageView, themePageMetadata } from "@/app/t/[id]/_view";

// セーフフィルターをオフにしている人向けのテーマページ。利用者が開く URL は /t/[id] のままで、
// cookie(gk_safe_filter=off)を見た next.config.ts の rewrites がここへ振り分ける。
// キャッシュの設定はオン用(app/t/[id]/page.tsx)と同じ。オン用とは別にキャッシュされ、
// オフの人が開いたテーマだけがその場で生成される(開く人がいなければ何も作られない)。
// 無効化は lib/revalidate.ts の revalidateTheme が両方の版に対して行う
export const revalidate = 1800;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/sf-off/t/[id]">): Promise<Metadata> {
  const { id } = await params;
  // 正規の URL は /t/[id]。この内部パスを直接開かれても検索エンジンには載せない
  return { ...(await themePageMetadata(id)), robots: { index: false }, alternates: { canonical: `/t/${id}` } };
}

export default async function SafeFilterOffThemePage({ params }: PageProps<"/sf-off/t/[id]">) {
  const { id } = await params;
  return <ThemePageView id={id} safeFilter={false} />;
}
