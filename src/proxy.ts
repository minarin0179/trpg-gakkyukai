import { NextRequest, NextResponse } from "next/server";
import { adminKey } from "@/lib/env";
import { ADMIN_COOKIE, ADMIN_TOKEN_MAX_AGE_MS, issueAdminToken, safeEqualKey } from "@/lib/admin-token";
import { legacyThemesDestination, tagPathAction } from "@/lib/themes-urls";

// /admin?key=<正しい鍵> でアクセスされたら、httpOnly Cookie を立てて
// ?key= を落とした /admin へリダイレクトする。以降はURLに鍵が残らず
// Cookie で認証される(認証済み判定は各ページ/アクションの isAdmin が行う)。
// Server Component のレンダリング中は Cookie を書けないため、この処理は
// middleware で行う必要がある。
// なお ?key= はフォームログイン(/admin/login)への移行期間の経路で、
// ログインが習慣になったら削除する(URLに鍵が残る・履歴に載るため)
//
// テーマ一覧の旧クエリ式URL(/themes?tab= / ?tag= / ?q=)は、一覧の ISR 化でパス式に
// 変えたので恒久リダイレクトで受ける。next.config の redirects は、名前付きキャプチャに
// 日本語(タグ名)が入ると Location ヘッダを作れず 500 になり、元のクエリも引き継いで
// しまう(?tab=fresh → /themes?tab=fresh の無限ループ)ため、ここで組み立てる。
// matcher をクエリ付きに限定しているので、素の /themes(CDN から返る ISR)は通らない
//
// タグ2個以上の一覧(パスにカンマを含む)は、ISR に書き込まない動的ページへ rewrite する。
// 組み合わせは事実上無限で、ボットに総当たりされると組み合わせの数だけ ISR を書き込み、
// 関数の CPU と Fast Origin Transfer を使い切った(2026-12)。並び順違いなどは正規の URL へ
// 寄せる(lib/themes-urls の tagPathAction)。matcher はカンマ(エンコード済み %2C を含む)を
// 含むパスに限るので、タグ1個のページ(CDN から返る ISR)はこれまでどおり proxy を通らない。
// matcher は Next.js がビルド時に静的解析するため、変数を使わずリテラルで書く

export const config = {
  matcher: [
    "/admin",
    { source: "/themes", has: [{ type: "query", key: "tag" }] },
    { source: "/themes", has: [{ type: "query", key: "q" }] },
    { source: "/themes", has: [{ type: "query", key: "tab" }] },
    "/themes/tag/:tag([^/]*(?:,|%2[Cc])[^/]*)",
    "/themes/tag/:tag([^/]*(?:,|%2[Cc])[^/]*)/all",
  ],
};

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/themes") {
    return NextResponse.redirect(new URL(legacyThemesDestination(req.nextUrl.searchParams), req.url), 308);
  }
  if (pathname.startsWith("/themes/tag/")) {
    const action = tagPathAction(pathname);
    if (action && "redirect" in action) return NextResponse.redirect(new URL(action.redirect, req.url), 308);
    if (action) return NextResponse.rewrite(new URL(action.rewrite, req.url));
    return NextResponse.next();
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
