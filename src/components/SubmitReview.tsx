// 投稿前の最終確認。投稿ボタンを押すとまず自動チェックが走り、その結果と
// 「投稿後は編集・削除できない」旨をこの1画面でまとめて確認してもらう。
// セーフフィルターの対象と判定された場合は、その旨と、書き直すか
// そのまま投稿するかの選択肢を出す(そのまま投稿したものは、
// セーフフィルターを使っている人には表示されない)。
import Link from "next/link";
import type { SubmitReview as Review } from "@/lib/action-result";

export function SubmitReview({
  review,
  noun,
  onRewrite,
  onConfirm,
  pending,
  note,
}: {
  review: Review;
  noun: "意見" | "テーマ";
  onRewrite: () => void;
  onConfirm: () => void;
  pending: boolean;
  // 送信できない理由などの補足(テーマ提案で bot 対策の確認待ちのときなど)
  note?: string;
}) {
  const flagged = review.items.length > 0;
  const verb = noun === "テーマ" ? "公開" : "投稿";
  const irreversible =
    noun === "テーマ"
      ? "公開後のテーマと最初の意見は編集・削除できません。"
      : "投稿後の編集・削除はできません。";
  return (
    <div
      role="alert"
      data-review={flagged ? "flagged" : "ok"}
      className={`rounded-md border p-3 text-sm leading-relaxed ${
        flagged ? "border-amber-400 bg-amber-50" : "border-stone-400 bg-white"
      }`}
    >
      {flagged ? (
        <>
          <p className="font-medium text-amber-950">
            自動チェックで、次に当たる可能性があると判定されました
          </p>
          <ul className="mt-1 list-disc pl-5 text-amber-950">
            {review.items.map((it, i) => (
              <li key={i}>
                {it.where && `${it.where}: `}
                {it.reasons.join("・")}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-stone-700">
            このまま{verb}すると、セーフフィルターを使っている人(既定の設定)には
            {noun === "テーマ" ? "該当する部分が" : "この意見が"}表示されません
            (投票の集計には含まれます)。言い方を変えれば、より多くの人に届きます。
            <Link href="/about#safe-filter" className="ml-1 underline">
              セーフフィルターとは
            </Link>
          </p>
          <p className="mt-2 font-medium text-stone-800">{irreversible}</p>
        </>
      ) : (
        <p className="font-medium text-stone-800">
          {irreversible}この内容で{verb}しますか?
        </p>
      )}
      {note && <p className="mt-2 text-xs text-stone-600">{note}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {flagged ? (
          <>
            <button
              type="button"
              onClick={onRewrite}
              className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-700"
            >
              書き直す
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={pending}
              className="rounded-md border border-stone-500 bg-white px-4 py-1.5 text-sm text-stone-700 hover:bg-stone-100 disabled:opacity-50"
            >
              {pending ? `${verb}中...` : `このまま${verb}する`}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onConfirm}
              disabled={pending}
              className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50"
            >
              {pending ? `${verb}中...` : `${verb}する`}
            </button>
            <button
              type="button"
              onClick={onRewrite}
              className="rounded-md border border-stone-500 bg-white px-4 py-1.5 text-sm text-stone-700 hover:bg-stone-100"
            >
              戻って直す
            </button>
          </>
        )}
      </div>
    </div>
  );
}
