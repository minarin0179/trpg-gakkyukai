import type { Metadata } from "next";
import { HomePageView } from "../_home";

// セーフフィルターをオフにしている人向けのトップ。利用者が開く URL は / のまま
// (振り分けと考え方は app/sf-off/t/[id]/page.tsx と同じ)
export const revalidate = 60;

export const metadata: Metadata = { robots: { index: false }, alternates: { canonical: "/" } };

export default function SafeFilterOffHomePage() {
  return <HomePageView safeFilter={false} />;
}
