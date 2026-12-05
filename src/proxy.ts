import { NextRequest, NextResponse } from "next/server";
import { adminKey } from "@/lib/env";
import { ADMIN_COOKIE, ADMIN_TOKEN_MAX_AGE_MS, issueAdminToken, safeEqualKey } from "@/lib/admin-token";
import { legacyTagPathDestination, themesQueryAction } from "@/lib/themes-urls";

// /admin?key=<正しい鍵> でアクセスされたら、httpOnly Cookie を立てて
// ?key= を落とした /admin へリダイレクトする。以降はURLに鍵が残らず
// Cookie で認証される(認証済み判定は各ページ/アクションの isAdmin が行う)。
// Server Component のレンダリング中は Cookie を書けないため、この処理は
// middleware で行う必要がある。
// なお ?key= はフォームログイン(/admin/login)への移行期間の経路で、
// ログインが習慣になったら削除する(URLに鍵が残る・履歴に載るため)
//
// テーマ一覧の URL(設計は lib/themes-urls.ts):
// - /themes?tag=… は、正規の形なら動的ページ /themes/tagged へ rewrite する(URL はそのまま)。
//   素の /themes は ISR なので、ページ側でクエリを読むとページ全体が動的描画になってしまう。
//   正規でない形(並び順・重複・余計なパラメータ)は正規の URL へ 308
// - 旧クエリ式(?tab= / ?q=)と旧パス式のタグ(/themes/tag/<a,b>)は恒久リダイレクト。
//   next.config の redirects は、名前付きキャプチャに日本語(タグ名)が入ると Location
//   ヘッダを作れず 500 になり、元のクエリも引き継いでしまうため、ここで組み立てる
// matcher をクエリ付きに限定しているので、素の /themes(CDN から返る ISR)は通らない
export const config = {
  matcher: [
    "/admin",
    { source: "/themes", has: [{ type: "query", key: "tag" }] },
    { source: "/themes", has: [{ type: "query", key: "q" }] },
    { source: "/themes", has: [{ type: "query", key: "tab" }] },
    "/themes/tag/:path*",
  ],
};

export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  if (pathname === "/themes") {
    const action = themesQueryAction(searchParams);
    if ("rewrite" in action) return NextResponse.rewrite(new URL(action.rewrite, req.url));
    return NextResponse.redirect(new URL(action.redirect, req.url), 308);
  }
  if (pathname.startsWith("/themes/tag/")) {
    return NextResponse.redirect(new URL(legacyTagPathDestination(pathname), req.url), 308);
  }

  const key = req.nextUrl.searchParams.get("key");
  const configured = adminKey();
  if (!key || !configured) return NextResponse.next();

  if (!(await safeEqualKey(key, configured))) return NextResponse.next(); // 不一致はそのまま(ページ側で404)

  const url = req.nextUrl.clone();
  url.searchParams.delete("key");
  const res = NextResponse.redirect(url);
  res.cookies.set(ADMIN_COOKIE, await issueAdminToken(configured), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ADMIN_TOKEN_MAX_AGE_MS / 1000,
    path: "/admin",
  });
  return res;
}
