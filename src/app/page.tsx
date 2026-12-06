import { HomePageView } from "./_home";

// トップは個人化データを持たない(featuredは共有情報)ので、ISRで60秒キャッシュし
// DB転送を大幅に削減する。新規テーマ等は最大60秒で反映される。
export const revalidate = 60;

// セーフフィルターがオンの人(既定)向けの版。オフの人は cookie によって
// /sf-off の版へ振り分けられる(URL は / のまま)
export default function HomePage() {
  return <HomePageView safeFilter />;
}
