"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createStatementAction } from "@/app/actions/statements";
import { type FormState, type ModerationWarning as Warning } from "@/lib/action-result";
import { STATEMENT_MAX } from "@/lib/config";
import { ModerationWarning } from "./ModerationWarning";

export function StatementForm({ themeId }: { themeId: string }) {
  const [text, setText] = useState("");
  const [justPosted, setJustPosted] = useState(false);
  // 自動チェックの警告。本文を書き換えたら消す(書き直した内容は改めてチェックされる)
  const [warning, setWarning] = useState<Warning | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const ackRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  // 投稿成功時のみ入力をクリア(エラー時は保持)し、投票への誘導を出す。
  // あわせてサーバーコンポーネントを再取得し、投稿した意見がリロードなしで
  // 投票デッキ・意見一覧に現れるようにする。
  // 副作用はeffectではなくアクション側に置く(成功したときだけ・1回だけ走らせたいため)
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      const result = await createStatementAction(prev, formData);
      if (ackRef.current) ackRef.current.value = "";
      setWarning(result.warning ?? null);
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
    // 投稿は編集・削除できないため、送信前にブラウザの確認ダイアログを挟む
    // (要望テーマの方針。Server Actionでもsubmitイベントは先に発火する)
    // 警告を見て「このまま投稿する」を選んだ再送信では、確認ダイアログは出さない
    // (警告の画面で既に選んでいるため)
    <form
      ref={formRef}
      action={formAction}
      onSubmit={(e) => {
        if (ackRef.current?.value === "1") return;
        if (!window.confirm("投稿後の編集・削除はできません。この内容で投稿しますか?")) {
          e.preventDefault();
        }
      }}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="themeId" value={themeId} />
      <input ref={ackRef} type="hidden" name="acknowledged" defaultValue="" />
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
          if (warning) setWarning(null);
        }}
        className="w-full rounded-md border border-stone-500 bg-white px-3 py-2 text-sm"
      />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {warning && (
        <ModerationWarning
          warning={warning}
          noun="意見"
          pending={pending}
          onRewrite={() => {
            setWarning(null);
            textRef.current?.focus();
          }}
          onProceed={() => {
            if (ackRef.current) ackRef.current.value = "1";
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
      <button
        type="submit"
        disabled={pending || warning !== null}
        className="self-end rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50"
      >
        {pending ? "投稿中..." : "意見を投稿"}
      </button>
    </form>
  );
}
