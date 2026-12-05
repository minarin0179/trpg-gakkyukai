"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

// タグ絞り込みのチップ・条件切り替え。行き先がタグ1個以下の一覧なら通常のリンク、
// 2個以上ならボタン(押したらクライアントで遷移)にする。
// タグの組み合わせは事実上無数にあり、リンクにするとボットがページごとに「タグをもう1個
// 足した URL」を辿り続けて総当たりになる(rel="nofollow" や robots.txt を守らないボットに
// 2026-12 に実際にやられた)。ボタンなら HTML 上に URL が現れないので辿られない
export function TagFilterLink({
  href,
  crawlable,
  className,
  children,
}: {
  href: string;
  crawlable: boolean;
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  if (crawlable) {
    return (
      <Link href={href} prefetch={false} rel="nofollow" className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => router.push(href)} className={className}>
      {children}
    </button>
  );
}
