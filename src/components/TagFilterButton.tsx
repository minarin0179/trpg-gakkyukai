"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

// タグ絞り込みへ移るチップ(一覧の絞り込み・条件切り替え、テーマページのタグ)。
// リンク(<a href>)にせず、押したらクライアントで遷移するボタンにする。押した後の
// 動き(画面の切り替え・URL・履歴)はリンクと同じで、違うのは HTML に行き先の URL が
// 書かれないことだけ。タグの組み合わせは事実上無数にあり、リンクにするとボットが
// ページごとに「タグをもう1個足した URL」を辿り続けて総当たりになる
// (rel="nofollow" や robots.txt を守らないボットに 2026-12 に実際にやられた)
export function TagFilterButton({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push(href)} className={className}>
      {children}
    </button>
  );
}
