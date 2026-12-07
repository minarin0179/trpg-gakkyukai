import type { NextConfig } from "next";

// 開発時にLAN内の実機(スマホ等)から http://<WSLのIP>:3000 でアクセスできるようにする。
// 本番には影響しない(dev専用設定)。IPは環境ごとに変わるので .env.local から読む
const devAllowedOrigins = (process.env.DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: devAllowedOrigins,
  // 最小限のセキュリティヘッダ。投票はワンクリックのため
  // クリックジャッキング対策(frame-ancestors)が主目的。
  // 完全なCSPはTurnstileとNextのインラインscriptの都合で
  // Report-Onlyから段階導入する予定。
  // なおTurnstileのiframeは自ページの「中」に描かれる(こちらが親)ため、
  // 自ページへのframe-ancestors 'none' の影響は受けない
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ];
  },
  // セーフフィルターをオフにしている人(cookie gk_safe_filter=off)には、オフ用に描いた版を返す。
  // URL は変わらない(リダイレクトではなくリライト)。CDN の入口で振り分けるので関数は起動せず、
  // オン用・オフ用はそれぞれ別にキャッシュされる。仕組みは src/lib/safe-filter.ts
  async rewrites() {
    return {
      beforeFiles: [
        // 名前は src/lib/safe-filter-cookie.ts と揃える
        ...[
          ["/", "/sf-off"],
          ["/t/:id", "/sf-off/t/:id"],
          ["/t/:id/report", "/sf-off/t/:id/report"],
        ].map(([source, destination]) => ({
          source,
          has: [{ type: "cookie" as const, key: "gk_safe_filter", value: "off" }],
          destination,
        })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  // 正規ドメイン以外(www・vercel.appエイリアス)を恒久リダイレクト。
  // Turnstileのホスト名不一致(エラー110200)の防止とSEOの正規化を兼ねる
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.trpg-gakkyukai.com" }],
        destination: "https://trpg-gakkyukai.com/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "trpg-gakkyukai.vercel.app" }],
        destination: "https://trpg-gakkyukai.com/:path*",
        permanent: true,
      },
      // 旧「結果ページ」のパス。/report へ改名(本家Polisの用語 Report に合わせた)。
      // 告知済みで外部にURLが出ているため恒久リダイレクトで受ける
      {
        source: "/t/:id/results",
        destination: "/t/:id/report",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
