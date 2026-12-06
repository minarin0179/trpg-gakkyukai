// 投稿時の自動チェックで、セーフフィルターの対象と判定されたときの警告。
// 投稿者は書き直すか、そのまま投稿するかを選ぶ(そのまま投稿したものは、
// セーフフィルターを使っている人には表示されない)。
import Link from "next/link";
import type { ModerationWarning as Warning } from "@/lib/action-result";

export function ModerationWarning({
  warning,
  noun,
  onRewrite,
  onProceed,
  pending,
}: {
  warning: Warning;
  noun: "意見" | "テーマ";
  onRewrite: () => void;
  onProceed: () => void;
  pending: boolean;
}) {
  return (
    <div role="alert" className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm leading-relaxed">
      <p className="font-medium text-amber-950">
        この内容は、自動チェックで次に当たる可能性があると判定されました
      </p>
      <ul className="mt-1 list-disc pl-5 text-amber-950">
        {warning.items.map((it, i) => (
          <li key={i}>
            {it.where && `${it.where}: `}
            {it.reasons.join("・")}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-stone-700">
        このまま投稿すると、セーフフィルターを使っている人(既定の設定)には
        {noun === "テーマ" ? "該当する部分が" : "この意見が"}表示されません
        (投票の集計には含まれます)。言い方を変えれば、より多くの人に届きます。
        <Link href="/about#safe-filter" className="ml-1 underline">
          セーフフィルターとは
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onRewrite}
          className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-700"
        >
          書き直す
        </button>
        <button
          type="button"
          onClick={onProceed}
          disabled={pending}
          className="rounded-md border border-stone-500 bg-white px-4 py-1.5 text-sm text-stone-700 hover:bg-stone-100 disabled:opacity-50"
        >
          このまま投稿する
        </button>
      </div>
    </div>
  );
}
