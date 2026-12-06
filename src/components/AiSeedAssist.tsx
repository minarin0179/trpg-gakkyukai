"use client";

// テーマ提案フォームの「AIで最初の意見を生成」。生成はサーバー側(OpenAI)で行うので、
// スマホを含むどの端末でも使える。結果は入力欄に追記するだけで、そのまま手直しできる。

import { useState, useTransition } from "react";
import { generateSeedsAction } from "@/app/actions/themes";

export function AiSeedAssist({
  title,
  description,
  onGenerated,
}: {
  title: string;
  description: string;
  onGenerated: (lines: string[]) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState("");

  function generate() {
    if (!title.trim()) {
      setErrorMsg("先にテーマ(問い)を入力してください");
      return;
    }
    setErrorMsg("");
    startTransition(async () => {
      try {
        const r = await generateSeedsAction(title, description);
        if ("error" in r) setErrorMsg(r.error);
        else onGenerated(r.lines);
      } catch {
        setErrorMsg("生成に失敗しました。時間を置いて試してください");
      }
    });
  }

  return (
    <div className="mb-2 flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={generate}
        disabled={pending}
        className="rounded-md bg-stone-900 px-5 py-2 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-50"
      >
        {pending ? "生成中..." : "AIで最初の意見を生成"}
      </button>
      {/* 送信先はホバーではなく常時テキストで示す(隠さない) */}
      <p className="text-xs leading-relaxed text-stone-500">
        テーマと説明を OpenAI に送り、AI が意見の案を作ります。入力欄に追加されるので、手直ししてから投稿してください。
      </p>
      {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
    </div>
  );
}
