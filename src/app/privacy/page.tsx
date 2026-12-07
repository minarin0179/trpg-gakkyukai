import type { Metadata } from "next";

export const metadata: Metadata = { title: "プライバシーポリシー" };

const H = "mb-2 text-base font-semibold";
const P = "text-sm leading-relaxed text-stone-700";
const UL = "list-disc pl-5 text-sm leading-relaxed text-stone-700";

export default function PrivacyPage() {
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="mb-1 text-xl font-bold">プライバシーポリシー</h1>
        <p className="text-xs text-stone-600">2026年8月27日 制定</p>
      </div>

      <section>
        <h2 className={H}>1. 基本方針</h2>
        <p className={P}>
          TRPG学級会は「個人情報を持たない」ことを設計方針とするサービスです。
          アカウント登録はなく、原則として氏名・メールアドレス・電話番号などの個人情報は収集しません。
          例外は、お問い合わせ時に任意でご記入いただく返信先(第2条)だけです。
        </p>
      </section>

      <section>
        <h2 className={H}>2. 収集する情報</h2>
        <ul className={UL}>
          <li>
            <strong>匿名参加者ID(cookie)</strong> — ブラウザごとに発行されるランダムなIDで、
            投票の重複防止と再訪時の状態復元に使います。実世界の身元とは紐づきません
          </li>
          <li>
            <strong>セーフフィルターの設定(cookie)</strong> — オフにした場合だけ保存されます。
            表示する内容の出し分けに使います
          </li>
          <li>
            <strong>投票・投稿内容</strong> — 賛成/反対/パスの投票、投稿された意見・テーマ・タグ
          </li>
          <li>
            <strong>投稿ごとの自動チェックの結果</strong> — セーフフィルターの対象かどうかと、該当したルールの項目
          </li>
          <li>
            <strong>お問い合わせの送信内容</strong> — 問い合わせ対応にのみ使用します。
            返信先の記入は任意です
          </li>
          <li>
            <strong>連投対策のための一時的な識別値</strong> — IPアドレスそのものは保存しません。
            IPアドレスから<strong>日替わりの方法で計算した復元不能な値</strong>を最大48時間保持します。
            計算方法が毎日変わるため、日をまたいだ突き合わせや長期的な追跡はできません
          </li>
        </ul>
      </section>

      <section>
        <h2 className={H}>3. 利用目的</h2>
        <ul className={UL}>
          <li>サービスの提供(投票の記録、意見マップの計算・表示)</li>
          <li>スパム・不正操作の防止</li>
        </ul>
      </section>

      <section>
        <h2 className={H}>4. 外部サービスへの送信</h2>
        <p className={P}>
          本サービスは以下の外部サービス上で動作します。ページの表示や機能の利用にあたり、
          お使いの端末または運営のサーバーから、各社へ次の情報が送信されます。
        </p>
        <ul className={UL}>
          <li>
            <strong>Vercel(ホスティング・アクセス計測)</strong> — IPアドレス・ブラウザの種類・
            閲覧ページ・日時など。ページ配信と、Cookieを使わないアクセス状況の把握(Vercel Web Analytics)に使用
          </li>
          <li>
            <strong>Cloudflare(Turnstile / bot対策)</strong> — IPアドレス・ブラウザの種類・操作情報など。
            テーマ提案フォームでのbot判定にのみ使用
          </li>
          <li>
            <strong>Supabase(データベース)</strong> — 投票・投稿などサービス上のデータの保存
          </li>
          <li>
            <strong>OpenAI(米国。投稿の自動チェック・最初の意見の生成)</strong> — 投稿ボタンを押した時点の
            テーマ・意見・タグの本文(公開に至らなかったものを含む)と、投稿先テーマのタイトル・説明。
            テーマ提案フォームで「AIで最初の意見を生成」を押したときは、入力中のテーマのタイトル・説明。
            自動チェックの導入前に投稿されたものも、判定のために送信します。
            ルールに照らした自動チェックと意見の案の生成にのみ使用し、
            投稿者を識別する情報(匿名ID・IPアドレス等)は送信しません。
            送信した内容は、OpenAI 側で不正利用の監視のため一定期間保存されることがあります。
            送信先での取り扱いは
            <a
              href="https://openai.com/enterprise-privacy/"
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              OpenAI の事業者向けデータの取り扱い
            </a>
            をご覧ください
          </li>
        </ul>
        <p className={P}>広告配信は行っていません。</p>
      </section>

      <section>
        <h2 className={H}>5. 第三者提供</h2>
        <p className={P}>
          第4条の外部サービスへの送信を除き、収集した情報を第三者に販売・提供することはありません。
          運営者自身は氏名・生のIPアドレスを保存しないため、法令に基づく開示請求があっても、
          運営者が保有する範囲で開示できる発信者情報は原則として存在しません。
          ただし、ホスティング事業者(Vercel)がアクセスログとして通信記録を一定期間保持している場合があります。
          いずれの場合も、保有する情報の範囲で法令・裁判所の命令に従い対応します。
        </p>
      </section>

      <section>
        <h2 className={H}>6. データの削除</h2>
        <ul className={UL}>
          <li>ブラウザのcookieを削除すると、匿名IDとあなたの結び付きは失われます</li>
          <li>投稿の削除を希望する場合は、該当投稿の「通報」から依頼してください。ただし匿名性のため本人確認ができず、対応できない場合があります</li>
        </ul>
      </section>

      <section>
        <h2 className={H}>7. 改定</h2>
        <p className={P}>本ポリシーを変更する場合は、以下の改定履歴に記載します。</p>
        <ul className={UL}>
          <li>2026年8月27日 制定。同日、IP関連の保持方法を「30日保存」から「日替わり計算値を最大48時間保持」に変更</li>
          <li>2026年8月27日 お問い合わせフォームの設置に伴い、収集する情報に送信内容を追記</li>
          <li>2026年8月27日 アクセス計測(Vercel Web Analytics、Cookie不使用)の利用を開始</li>
          <li>2026年12月6日 外部サービスに投稿の自動チェックと最初の意見の生成(OpenAI)を追加し、収集する情報にセーフフィルターの設定と自動チェックの結果を追記し、データベースの記載をSupabaseに更新</li>
        </ul>
      </section>
    </article>
  );
}
