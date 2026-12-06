"use client";

import { useState, useTransition } from "react";
import { castVoteAction } from "@/app/actions/statements";
import { ReportButton } from "./ReportButton";
import { usePersonalization } from "./ThemePersonalization";
import { SafeFilterNotice, SafeFilterRevealScope, useSafeFilterActive } from "./SafeFilter";

// filtered: セーフフィルターの対象。フィルターがオンの間は一覧に出さない
type S = { id: number; text: string; filtered?: boolean; filterReasons?: string[] | null };

const OPTIONS: { v: number; label: string; on: string }[] = [
  { v: 1, label: "賛成", on: "bg-emerald-600 text-white" },
  { v: 0, label: "パス", on: "bg-stone-400 text-white" },
  { v: -1, label: "反対", on: "bg-rose-600 text-white" },
];

// すべての意見の一覧。各意見に「自分の現在の投票」を表示し、その場で押し直せる(訂正)。
// 自分の投票状態は ThemePersonalization から取得・更新する(投票デッキと即時に同期)。
// セーフフィルターの「表示する」は、この一覧だけ一時的に表示する(SafeFilterRevealScope)
export function StatementList(props: { themeId: string; statements: S[] }) {
  return (
    <SafeFilterRevealScope>
      <StatementListInner {...props} />
    </SafeFilterRevealScope>
  );
}

function StatementListInner({ themeId, statements }: { themeId: string; statements: S[] }) {
  const { votes, setVote, refresh } = usePersonalization();
  const hideFiltered = useSafeFilterActive();
  const shown = hideFiltered ? statements.filter((s) => !s.filtered) : statements;
  const filteredCount = statements.filter((s) => s.filtered).length;
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function change(statementId: number, value: number) {
    if (votes[statementId] === value || pendingId !== null) return;
    setVote(statementId, value); // 楽観的更新(デッキ側にも即反映)
    setPendingId(statementId);
    startTransition(async () => {
      try {
        const res = await castVoteAction(themeId, statementId, value);
        if (!res.ok) {
          // 拒否された票を巻き戻す(サーバーの実状態を取り直す)
          setError(res.error);
          refresh();
        } else {
          setError(null);
        }
      } finally {
        setPendingId(null);
      }
    });
  }

  return (
    <>
      {error && (
        <p className="mb-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      )}
      <ul className="flex flex-col gap-2">
      {shown.map((s) => {
        const cur = votes[s.id];
        return (
          <li
            key={s.id}
            className="rounded-md border border-stone-400 bg-white px-3 py-2 text-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                {s.text}
              </span>
              <ReportButton targetType="statement" targetId={String(s.id)} />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="inline-flex overflow-hidden rounded-md border border-stone-300">
                {OPTIONS.map((o) => (
                  <button
                    key={o.v}
                    onClick={() => change(s.id, o.v)}
                    disabled={pendingId === s.id}
                    className={`px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                      cur === o.v
                        ? o.on
                        : "text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {cur === undefined && <span className="text-xs text-stone-500">未回答</span>}
            </div>
          </li>
        );
      })}
      </ul>
      <div className="mt-3">
        <SafeFilterNotice count={filteredCount} />
      </div>
    </>
  );
}
