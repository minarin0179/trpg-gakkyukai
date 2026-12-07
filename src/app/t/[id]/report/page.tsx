import type { Metadata } from "next";
import { ReportPageView, reportPageMetadata } from "./_view";

// 各意見の投票内訳(本家Polisのレポート画面に相当する公開集計)。
// 構成: 概況 → グループを越えた合意 → 意見グループ → すべての意見。
// 多数決と誤読される「多数派」の切り口は置かず、グループを越えた合意を前面に出す。
// 意見ごとに全体とグループ別の内訳を本家レポートのように横並びで比較できるようにする。
// 投票・訂正のUIとはページを分離する: 割合を見ながら自分の投票を直す動線を
// 作らないための設計判断(要望テーマ spin_ihvaFbg の議論より)。
// 全員に同じ内容なのでISRでCDN共有し、鮮度は5分で十分とする
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/t/[id]/report">): Promise<Metadata> {
  const { id } = await params;
  return reportPageMetadata(id);
}

// セーフフィルターがオンの人(既定)向けの版。オフの人は cookie によって
// /sf-off/t/[id]/report の版へ振り分けられる(URL は /t/[id]/report のまま)
export default async function ResultsPage({ params }: PageProps<"/t/[id]/report">) {
  const { id } = await params;
  return <ReportPageView id={id} safeFilter />;
}
