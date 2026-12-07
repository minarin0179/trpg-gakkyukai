import type { Metadata } from "next";
import { ReportPageView, reportPageMetadata } from "@/app/t/[id]/report/_view";

// セーフフィルターをオフにしている人向けの結果レポート。利用者が開く URL は /t/[id]/report のまま
// (振り分けと考え方は app/sf-off/t/[id]/page.tsx と同じ)
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/sf-off/t/[id]/report">): Promise<Metadata> {
  const { id } = await params;
  return reportPageMetadata(id); // もともと noindex
}

export default async function SafeFilterOffResultsPage({ params }: PageProps<"/sf-off/t/[id]/report">) {
  const { id } = await params;
  return <ReportPageView id={id} safeFilter={false} />;
}
