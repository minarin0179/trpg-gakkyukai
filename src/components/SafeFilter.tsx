"use client";

// セーフフィルターまわりの表示部品。設定そのものは src/lib/safe-filter.ts。
// フィルター対象かどうかはサーバーが判定済み(moderation 列)で、ここでは
// 利用者の設定に応じて出し分けるだけ(ページ本体はISRで全員共通のため)。

import { createContext, useContext, useState, type ReactNode } from "react";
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

// 一覧ごとの「一時的に表示する」の状態。この範囲(1つの一覧)の中だけで、対象を表示する。
// 設定(cookie)は変えず、ページを離れると元に戻る
const RevealContext = createContext<{ revealed: boolean; setRevealed: (v: boolean) => void } | null>(
  null,
);

export function SafeFilterRevealScope({ children }: { children: ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  return <RevealContext value={{ revealed, setRevealed }}>{children}</RevealContext>;
}

// この一覧で対象を隠すか(セーフフィルターがオンで、一時的な表示もしていない)
export function useSafeFilterActive(): boolean {
  const on = useSafeFilter();
  const reveal = useContext(RevealContext);
  return on && !reveal?.revealed;
}

// 一覧の末尾などに出す「N件を非表示にしています」の案内。対象が無ければ何も出さない。
// SafeFilterRevealScope の中では「表示する」でその一覧だけ一時的に表示する(設定は変えない)。
// 範囲の外(テーマ一覧)では、設定そのものを切り替える
export function SafeFilterNotice({ count, noun = "件" }: { count: number; noun?: string }) {
  const on = useSafeFilter();
  const reveal = useContext(RevealContext);
  // オフの人には出さない(どれが対象かを意識させず、先入観なく読めるように)
  if (count === 0 || !on) return null;
  if (reveal?.revealed) {
    return (
      <p className="text-center text-xs text-stone-500">
        {`セーフフィルターの対象${count}${noun}を一時的に表示しています。`}
        <button
          type="button"
          onClick={() => reveal.setRevealed(false)}
          className="ml-1 underline decoration-stone-400 underline-offset-2 hover:text-stone-700"
        >
          隠す
        </button>
      </p>
    );
  }
  return (
    <p className="text-center text-xs text-stone-500">
      {`セーフフィルターにより${count}${noun}を非表示にしています。`}
      <button
        type="button"
        onClick={() => (reveal ? reveal.setRevealed(true) : setSafeFilter(false))}
        className="ml-1 underline decoration-stone-400 underline-offset-2 hover:text-stone-700"
      >
        表示する
      </button>
      <Link href="/about#safe-filter" className="ml-2 underline decoration-stone-400 underline-offset-2">
        セーフフィルターとは
      </Link>
    </p>
  );
}

// フィルター対象であることを示す小さな印。セーフフィルターがオンの人が、対象のテーマを
// 「このテーマを表示する」で開いたときにだけ出す(オフの人には対象であることを示さない)
export function FilteredBadge({ reasons }: { reasons?: string[] | null }) {
  return (
    <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-900">
      フィルター対象{reasons && reasons.length > 0 ? `: ${reasons.join("・")}` : ""}
    </span>
  );
}

// サーバー描画した要素のうち、フィルター対象のものをオンの間だけ隠す
export function SafeFilterHidden({ filtered, children }: { filtered: boolean; children: ReactNode }) {
  const active = useSafeFilterActive();
  if (filtered && active) return null;
  // オフの人には対象であることを示さない(先入観なく読めるように)
  return <>{children}</>;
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
  // オフの人には対象であることを示さず、そのまま見せる
  if (!filtered || !on) return <>{children}</>;
  if (revealed) {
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
