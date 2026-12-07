// Server Action の戻り値の型を2つに絞る。フォーム用(useActionState)は FormState、
// プログラム呼び出し用は ActionResult を使う。
// ActionResult を判別可能なユニオンにしておくと、成功時だけ data が読める形になり、
// 呼び出し側で ok の確認漏れと「エラー文言が無い失敗」の両方を型で防げる
export type FormState = { error?: string; done?: boolean; review?: SubmitReview };
// 投稿は「チェック → 最終確認 → 投稿」の2往復で行う。1往復目(intent=check)は
// 自動チェックだけを行い、結果を review として返す(保存はしない)。
// items が空なら問題なし。空でなければセーフフィルターの対象になる部分で、
// where はどの部分が該当したか(意見の投稿では空、テーマでは「タイトル・説明」など)。
// 投稿者は最終確認の画面で、書き直すか投稿する(intent=post で再送信する)かを選ぶ
// ticket は判定結果の確認票(署名つき)。intent=post のときに送り返すと、同じ文面は判定し直さない
export type SubmitReview = { items: { where: string; reasons: string[] }[]; ticket?: string };
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };
