"use client";

import type { ReactNode } from "react";

// タグ絞り込みへ移るチップ(一覧の絞り込み・条件切り替え、テーマページのタグ)。
// リンク(<a href>)にせず、押したら遷移するボタンにする。違うのは HTML に行き先の
// URL が書かれないことだけ。タグの組み合わせは事実上無数にあり、リンクにするとボットが
// ページごとに「タグをもう1個足した URL」を辿り続けて総当たりになる
// (rel="nofollow" や robots.txt を守らないボットに 2026-12 に実際にやられた)。
//
// 遷移はクライアント遷移(router.push)ではなく通常のページ遷移にする。絞り込みの
// URL(/themes?tag=)は素の /themes と同じパスで、proxy の rewrite で別ページ
// (/themes/tagged)を描いている。クライアントルーターは ISR の /themes を
// クエリ違いでも同じページとして使い回し、サーバーに取りに行かないため、
// URL だけ変わって一覧が絞り込まれない(プレビューで確認済み)
export function TagFilterButton({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={() => window.location.assign(href)} className={className}>
      {children}
    </button>
  );
}
