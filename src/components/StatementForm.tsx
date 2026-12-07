"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createStatementAction } from "@/app/actions/statements";
import { type FormState, type SubmitReview as Review } from "@/lib/action-result";
import { STATEMENT_MAX } from "@/lib/config";
import { SubmitReview } from "./SubmitReview";

export function StatementForm({ themeId }: { themeId: string }) {
  const [text, setText] = useState("");
  const [justPosted, setJustPosted] = useState(false);
  // 自動チェックの結果と最終確認。本文を書き換えたら消す(書き直した内容は改めてチェックされる)
  const [review, setReview] = useState<Review | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const intentRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  // 投稿成功時のみ入力をクリア(エラー時は保持)し、投票への誘導を出す。
  // あわせてサーバーコンポーネントを再取得し、投稿した意見がリロードなしで
  // 投票デッキ・意見一覧に現れるようにする。
  // 副作用はeffectではなくアクション側に置く(成功したときだけ・1回だけ走らせたいため)
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      const result = await createStatementAction(prev, formData);
      if (intentRef.current) intentRef.current.value = "check";
      setReview(result.review ?? null);
      if (result.done) {
        setText("");
        setJustPosted(true);
        router.refresh();
      }
      return result;
    },
    {},
  );

  return (
    // 投稿は編集・削除できないため、投稿ボタンではまず自動チェックだけを行い(intent=check)、
    // その結果と「編集・削除できない」旨を SubmitReview でまとめて確認してから
    // 投稿する(intent=post で再送信)。要望テーマの方針で設けていた確認ダイアログはこれに統合した
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="themeId" value={themeId} />
      <input ref={intentRef} type="hidden" name="intent" defaultValue="check" />
      {/* チェック時の判定の確認票。公開時に送り返すと、同じ文面は判定し直さない */}
      <input type="hidden" name="moderationTicket" value={review?.ticket ?? ""} />
      <textarea
        ref={textRef}
        name="text"
        required
        minLength={2}
        maxLength={STATEMENT_MAX}
        rows={2}
        placeholder={`あなたの意見(${STATEMENT_MAX}文字まで)`}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (justPosted) setJustPosted(false);
          if (review) setReview(null);
        }}
        className="w-full rounded-md border border-stone-500 bg-white px-3 py-2 text-sm"
      />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {review && (
        <SubmitReview
          review={review}
          noun="意見"
          pending={pending}
          onRewrite={() => {
            setReview(null);
            textRef.current?.focus();
          }}
          onConfirm={() => {
            if (intentRef.current) intentRef.current.value = "post";
            formRef.current?.requestSubmit();
          }}
        />
      )}
      {justPosted && (
        // 投稿直後はエンゲージメントが高い。この瞬間に投票へ橋渡しする
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          投稿しました。ほかの人の意見にも
          <button
            type="button"
            onClick={() => document.getElementById("vote")?.scrollIntoView({ behavior: "smooth" })}
            className="font-medium underline"
          >
            投票してみませんか?
          </button>
          投票が集まると意見マップがはっきりしていきます。
        </p>
      )}
      {!review && (
        <button
          type="submit"
          disabled={pending}
          className="self-end rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50"
        >
          {pending ? "チェック中..." : "意見を投稿"}
        </button>
      )}
    </form>
  );
}
