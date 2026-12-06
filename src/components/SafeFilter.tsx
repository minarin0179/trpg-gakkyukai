"use client";

// セーフフィルターまわりの表示部品。設定そのものは src/lib/safe-filter.ts。
// フィルター対象かどうかはサーバーが判定済み(moderation 列)で、ここでは
// 利用者の設定に応じて出し分けるだけ(ページ本体はISRで全員共通のため)。

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { SafeFilterServerContext, setSafeFilter, useSafeFilter } from "@/lib/safe-filter";

// オン用・オフ用に描き分けたページで、サーバー描画時のセーフフィルターの値を渡す
export function SafeFilterServerValue({ on, children }: { on: boolean; children: ReactNode }) {
  return <SafeFilterServerContext value={on}>{children}</SafeFilterServerContext>;
}

// テーマ一覧の上部(「タグで絞り込み」の行の右端)に置く小さな切り替え
export function SafeFilterSwitch() {
  const on = useSafeFilter();
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-stone-600">
      <Link
        href="/about#safe-filter"
        className="underline decoration-stone-400 underline-offset-2 hover:text-stone-800"
        title="サイトのルールに反するおそれがあると自動チェックで判定された投稿を表示しない設定(この端末だけ)"
      >
        セーフフィルター
      </Link>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="セーフフィルター"
        onClick={() => setSafeFilter(!on)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
          on ? "bg-stone-800" : "bg-stone-300"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${
            on ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </span>
  );
}

// 一覧の末尾などに出す「N件を非表示にしています」の案内。対象が無ければ何も出さない
export function SafeFilterNotice({ count, noun = "件" }: { count: number; noun?: string }) {
  const on = useSafeFilter();
  if (count === 0) return null;
  return (
    <p className="text-center text-xs text-stone-500">
      {on
        ? `セーフフィルターにより${count}${noun}を非表示にしています。`
        : `セーフフィルターの対象${count}${noun}を表示しています。`}
      <button
        type="button"
        onClick={() => setSafeFilter(!on)}
        className="ml-1 underline decoration-stone-400 underline-offset-2 hover:text-stone-700"
      >
        {on ? "表示する" : "非表示に戻す"}
      </button>
      <Link href="/about#safe-filter" className="ml-2 underline decoration-stone-400 underline-offset-2">
        セーフフィルターとは
      </Link>
    </p>
  );
}

// フィルター対象であることを示す小さな印(フィルターをオフにして見ている人向け)
export function FilteredBadge({ reasons }: { reasons?: string[] | null }) {
  return (
    <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-900">
      フィルター対象{reasons && reasons.length > 0 ? `: ${reasons.join("・")}` : ""}
    </span>
  );
}

// サーバー描画した要素のうち、フィルター対象のものをオンの間だけ隠す
export function SafeFilterHidden({
  filtered,
  reasons,
  children,
}: {
  filtered: boolean;
  reasons?: string[] | null;
  children: ReactNode;
}) {
  const on = useSafeFilter();
  if (!filtered) return <>{children}</>;
  if (on) return null;
  return (
    <div>
      <FilteredBadge reasons={reasons} />
      {children}
    </div>
  );
}

// フィルター対象のテーマを開いたとき、オンなら中身の代わりに案内を出す。
// 「このテーマを表示する」はこのページを開いている間だけ有効(設定は変えない)
export function FilteredThemeGate({
  filtered,
  reasons,
  children,
}: {
  filtered: boolean;
  reasons?: string[] | null;
  children: ReactNode;
}) {
  const on = useSafeFilter();
  const [revealed, setRevealed] = useState(false);
  if (!filtered) return <>{children}</>;
  if (!on || revealed) {
    return (
      <>
        <div className="mb-3">
          <FilteredBadge reasons={reasons} />
        </div>
        {children}
      </>
    );
  }
  return (
    <div className="rounded-lg border border-stone-400 bg-white p-6 text-sm leading-relaxed">
      <p className="font-semibold">このテーマはセーフフィルターで非表示になっています</p>
      <p className="mt-2 text-stone-700">
        自動チェックで
        {reasons && reasons.length > 0 ? `「${reasons.join("」「")}」` : "サイトのルール"}
        に当たる可能性があると判定されたテーマです。
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-700"
        >
          このテーマを表示する
        </button>
        <Link href="/themes" className="text-stone-600 underline">
          テーマ一覧へ
        </Link>
        <Link href="/about#safe-filter" className="text-stone-600 underline">
          セーフフィルターとは
        </Link>
      </div>
    </div>
  );
}
