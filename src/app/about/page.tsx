import type { Metadata } from "next";
import Link from "next/link";
import { TopicGuidelines } from "@/components/TopicGuidelines";
import { REMOVAL_CRITERIA } from "@/lib/rules";
import { MAP_MIN_VOTES, RANKING } from "@/lib/config";

export const metadata: Metadata = { title: "このサイトについて" };

export default function AboutPage() {
  return (
    <article className="prose-sm mx-auto flex max-w-2xl flex-col gap-8">
      <section>
        <h1 className="mb-3 text-xl font-bold">このサイトについて</h1>
        <p className="text-sm leading-relaxed text-stone-700">
          <strong>TRPG学級会</strong>は、TRPGにまつわる論点への「賛成 / 反対 / パス」の投票から、
          意見グループの地図と、グループを越えて合意されている意見を見つけ出す場所です。
          SNSのリプライ欄と違って、ここでは誰かを言い負かす必要はありません。
        </p>
        <nav aria-label="目次" className="mt-3 rounded-md border border-stone-300 bg-white px-4 py-3 text-sm">
          <ul className="flex flex-col gap-1">
            <li>
              <a href="#howto" className="underline">使い方</a>
              <span className="text-stone-500">(投票のしかた・意見マップの見かた)</span>
            </li>
            <li>
              <a href="#rules" className="underline">ルール</a>
              <span className="text-stone-500">(テーマにできること・自動チェック・セーフフィルター・削除基準)</span>
            </li>
            <li>
              <a href="#privacy" className="underline">プライバシー</a>
            </li>
            <li>
              <a href="#transparency" className="underline">透明性 — アルゴリズムの詳細</a>
            </li>
          </ul>
        </nav>
      </section>

      <section id="howto" className="scroll-mt-20 flex flex-col gap-5">
        <h2 className="border-b border-stone-300 pb-1 text-lg font-bold">使い方</h2>
        <section id="voting" className="scroll-mt-20">
          <h3 className="mb-2 text-base font-semibold">投票のしかた</h3>
          <ul className="list-disc pl-5 text-sm leading-relaxed text-stone-700">
            <li>賛成・反対は直感で答えてかまいません。深く考え込む必要はありません</li>
            <li>
              <strong>前提に賛成できない意見や、答えるのが難しい意見は「パス」で構いません。</strong>
              パスも意見の地形を描く材料になる、意味のある回答です
            </li>
            <li>
              前提そのものに異議があるときは、その視点を新しい意見として投稿すると、
              みんなが投票できる形で議論に加わります
            </li>
            <li>投稿した意見とテーマは、あとから編集・削除できません。投稿前に読み直してください</li>
          </ul>
        </section>

        <section id="map" className="scroll-mt-20">
          <h3 className="mb-2 text-base font-semibold">意見マップの見かた</h3>
          <ul className="list-disc pl-5 text-sm leading-relaxed text-stone-700">
            <li>マップの点は参加者です。近くにいる人ほど投票のパターンが似ています</li>
            <li>マップに表示されるには一定数(標準で{MAP_MIN_VOTES}票、意見が少ないテーマではその意見数)の投票が必要です。加えて、投票の傾向がはっきりした参加者から順に表示されるため、参加が少ないうちは一部の人だけが現れます</li>
            <li>投票の傾向が似た参加者は、自動で意見グループ(最大5つ)にまとまります</li>
            <li>立場の違うグループのどれもが賛成した意見は「グループを越えた合意」として表示されます</li>
          </ul>
        </section>
      </section>

      <section id="rules" className="scroll-mt-20 flex flex-col gap-5">
        <h2 className="border-b border-stone-300 pb-1 text-lg font-bold">ルール</h2>
        <section id="topics" className="scroll-mt-20">
          <h3 className="mb-2 text-base font-semibold">テーマにできること・できないこと</h3>
          <TopicGuidelines />
        </section>

        <section id="checks" className="scroll-mt-20">
          <h3 className="mb-2 text-base font-semibold">投稿時の自動チェック</h3>
          <p className="text-sm leading-relaxed text-stone-700">
            テーマと意見は、ルールに照らした AI による自動チェックを経て、すぐに公開されます(人による事前審査はありません)。
          </p>
          <ul className="mt-2 list-disc pl-5 text-sm leading-relaxed text-stone-700">
            <li>違法な表現・個人情報の暴露・法令違反に当たるものは投稿できません</li>
            <li>
              個人への攻撃(ほかの投稿者やテーマ作成者を揶揄するものを含む)・差別や蔑称・{""}
              過度な性や暴力の表現に当たる可能性があるものは、投稿前に警告を表示します。{""}
              書き直すか、そのまま投稿するかを選べます
            </li>
            <li>自動チェックができないとき(障害時など)は、投稿をお断りすることがあります</li>
            <li>
              自動チェックは、ルールに反する投稿がないことを保証するものではありません。{""}
              見つけた場合は通報してください
            </li>
          </ul>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">
            このほか、URL・メールアドレス・電話番号・SNSアカウント名・同じ文字の連打・同じテーマ内での重複は、
            スパムと個人特定の入口を塞ぐため、内容に関わらず投稿できません。
            特定の単語が含まれているだけで投稿を止めることはありません(「殺す」「ロスト」などは TRPG では普通に使う言葉のため)。
          </p>
        </section>

        <section id="safe-filter" className="scroll-mt-20">
          <h3 className="mb-2 text-base font-semibold">セーフフィルター</h3>
          <p className="text-sm leading-relaxed text-stone-700">
            自動チェックで警告が出たうえで、そのまま投稿されたものはセーフフィルターの対象になります。
          </p>
          <ul className="mt-2 list-disc pl-5 text-sm leading-relaxed text-stone-700">
            <li>
              セーフフィルターがオンの人には、意見の一覧のほか、グループを越えて一致した意見や{""}
              意見コンパスなどにも表示されません
            </li>
            <li>
              セーフフィルターは既定でオンになっています。
              <Link href="/themes" className="underline">
                テーマ一覧
              </Link>
              の上部で切り替えられ、設定はこの端末だけに保存されます
            </li>
            <li>対象の投稿も投票の集計には含まれるので、オンでもオフでも集計結果は同じです</li>
          </ul>
        </section>

        <section id="removal" className="scroll-mt-20">
          <h3 className="mb-2 text-base font-semibold">削除基準</h3>
          <p className="text-sm leading-relaxed text-stone-700">
            運営が投稿を削除するのは、次のルールに抵触するものだけです。
          </p>
          <ol className="mt-2 list-decimal pl-5 text-sm text-stone-700">
            {REMOVAL_CRITERIA.map((c) => (
              <li key={c.label}>{c.detail}</li>
            ))}
          </ol>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">
            <strong>「不快である」「論争的である」は削除理由になりません。</strong>
            対立のある話題を扱うことが、この場所の目的だからです。
          </p>
        </section>
      </section>

      <section id="privacy" className="scroll-mt-20">
        <h2 className="mb-3 border-b border-stone-300 pb-1 text-lg font-bold">プライバシー</h2>
        <ul className="list-disc pl-5 text-sm text-stone-700">
          <li>アカウント登録はなく、氏名・メールアドレス等の個人情報は収集しません</li>
          <li>参加者の識別はブラウザに保存される匿名ID(cookie)のみで行います</li>
          <li>IPアドレスは保存しません(連投対策用に日替わりで計算される復元不能な値を最大48時間だけ保持)</li>
          <li>投票データは統計処理と意見マップの表示にのみ使用します</li>
        </ul>
        <p className="mt-2 text-sm text-stone-700">
          詳細は<a href="/privacy" className="underline">プライバシーポリシー</a>と
          <a href="/terms" className="underline">利用規約</a>を参照してください。
        </p>
      </section>

      <section id="transparency" className="scroll-mt-20">
        <h2 className="mb-3 border-b border-stone-300 pb-1 text-lg font-bold">透明性 — アルゴリズムの詳細</h2>
        <p className="text-sm leading-relaxed text-stone-700">
          運営の裁量が結果に入り込む余地を減らす設計にしています。
          細かい話なので、興味のある方向けです。
        </p>
        <ul className="mt-2 list-disc pl-5 text-sm leading-relaxed text-stone-700">
          <li>
            意見マップの計算は、
            <a href="https://pol.is" className="underline" rel="noopener">Polis</a>
            の公開アルゴリズムを再実装したオープンソースライブラリ
            <a href="https://github.com/polis-community/red-dwarf" className="underline" rel="noopener">red-dwarf</a>
            (v0.4.0, MPL 2.0)をデフォルトパラメータのまま使用。投票の行列を主成分分析(PCA)で
            2次元に落とし、k-meansでグループを検出します(手法の詳細はPolisの論文 Small et al. 2021)
          </li>
          <li>乱数シードを固定しているため、同じ投票データからは常に同じマップが生成されます</li>
          <li>
            「人気」一覧の並び順は Hacker News と同じ時間減衰ランキング(
            {RANKING.windowDays !== null ? `直近${RANKING.windowDays}日間の投票者数` : "投票者数"}
            {" ÷ (経過日数 + 2)"}
            {RANKING.gravity !== 1 && <sup>{RANKING.gravity}</sup>})。古いテーマは自然に沈み、
            運営が手動で順位を操作することはありません
          </li>
          <li>
            多重投票について: 匿名参加のため技術的には同一人物の複数参加が可能ですが、
            ここは多数決ではなく意見の「地形」を描く場です。同じ投票パターンを水増ししても
            地形はほぼ変わらず、「グループを越えた合意」は1つのグループの水増しでは作れません
          </li>
          <li>
            このサイトのソースコードは
            <a
              href="https://github.com/minarin0179/trpg-gakkyukai"
              className="underline"
              rel="noopener"
            >
              GitHubで公開
            </a>
            しています。投票の集計や意見マップの計算の実装を、誰でも直接確認できます
          </li>
          <li>パラメータや基準を変更した場合は、このページの記載を更新します</li>
        </ul>
      </section>
    </article>
  );
}
