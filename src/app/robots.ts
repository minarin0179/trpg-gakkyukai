import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // タグ絞り込みは複数選択の組み合わせでURLが無限に増えるため、クローラーには
    // 辿らせない(実測: GPTBotが1日3.5万回 /themes?tag=... を取得しDBと関数を消費した)。
    // 検索は検索語ごとに関数実行になるので同様。ランダムに開く・ランダムタブは開くたびに中身が変わるだけ。
    // タグ絞り込みは /themes?tag= (裏では /themes/tagged)。旧パス式 /themes/tag/ は
    // リダイレクトのみだが、除外は念のため残す。
    // 一覧の各タブ・各テーマページ・レポートは従来どおり許可する
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/themes?",
          "/themes/tag/",
          "/themes/tagged",
          "/themes/search",
          "/themes/random",
          "/themes/shuffle",
          "/sf-off/",
          "/api/",
          "/admin",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
