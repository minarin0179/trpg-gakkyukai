import type { Metadata } from "next";
import { TopicGuidelines } from "@/components/TopicGuidelines";
import { REMOVAL_CRITERIA } from "@/lib/rules";
import { MAP_MIN_VOTES, RANKING } from "@/lib/config";
import { SafeFilterToggle } from "@/components/SafeFilter";

export const metadata: Metadata = { title: "ルールと仕組み" };

export default function AboutPage() {
  return (
    <article className="prose-sm mx-auto flex max-w-2xl flex-col gap-8">
      <section>
        <h1 className="mb-3 text-xl font-bold">ルールと仕組み</h1>
        <p className="text-sm leading-relaxed text-stone-700">
          <strong>TRPG学級会</strong>は、TRPGにまつわる論点への「賛成 / 反対 / パス」の投票から、
          意見グループの地図と、グループを越えて合意されている意見を見つけ出す場所です。
          SNSのリプライ欄と違って、ここでは誰かを言い負かす必要はありません。
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">テーマにできること・できないこと</h2>
        <TopicGuidelines />
      </section>

      <section id="checks" className="scroll-mt-20">
        <h2 className="mb-2 text-base font-semibold">投稿時の自動チェック</h2>
        <p className="text-sm leading-relaxed text-stone-700">
          テーマと意見は、人による事前審査なしで即時公開されます。そのかわり投稿時に、
          このページのルールに照らした自動チェックが入ります(2026年12月から)。
        </p>

        <h3 className="mt-4 mb-1 text-sm font-semibold">投稿できないもの</h3>
        <ul className="list-disc pl-5 text-sm leading-relaxed text-stone-700">
          <li>
            違法な表現・個人情報の暴露・法令違反(無断転載や海賊版への誘導など)に当たると
            判定されたもの。法的な問題に直結するため、書き直さない限り投稿できません
          </li>
          <li>
            URL・メールアドレス・電話番号・SNSアカウント名・同一文字の連打・同一テーマ内の重複投稿。
            内容の善悪に関わらず形で判定でき、スパムと個人特定の入口になるため弾いています
          </li>
        </ul>

        <h3 id="safe-filter" className="mt-4 mb-1 scroll-mt-20 text-sm font-semibold">
          セーフフィルター
        </h3>
        <ul className="list-disc pl-5 text-sm leading-relaxed text-stone-700">
          <li>
            個人への攻撃(ほかの投稿者やテーマ作成者を指して揶揄・見下すものを含む)、
            差別や蔑称、過度な性・暴力表現に当たる可能性があると判定されると、投稿前に警告が出ます。
            テーマは、フィルターされると中の投票ごと見えなくなるため、特に露骨なものだけが対象です
          </li>
          <li>
            警告が出ても、書き直すか、そのまま投稿するかは投稿者が選べます。
            そのまま投稿されたものはセーフフィルターの対象になり、フィルターを使っている人
            (既定の設定)には表示されません
          </li>
          <li>
            対象の投稿も投票の集計と意見マップの計算には含まれ、フィルターの有無で集計結果は変わりません。
            ただし「グループを越えた合意」やグループを特徴づける意見、意見コンパスなどの目立つ場所には、
            選ばれても表示しません
          </li>
          <li>
            意見の中身への反対・反論や、遊び方・プレイヤー層への好き嫌い、辛口の意見は対象外です。
            対象にならなかった意見への評価は、投票とパスで示してください
          </li>
        </ul>
        <div className="mt-3 rounded-md border border-stone-400 bg-white p-3">
          <SafeFilterToggle />
        </div>

        <h3 className="mt-4 mb-1 text-sm font-semibold">判定のしかた</h3>
        <ul className="list-disc pl-5 text-sm leading-relaxed text-stone-700">
          <li>
            判定はOpenAIの言語モデル(Decisions API)で行い、このページの「テーマにできないこと」と
            下の削除基準の文面をそのまま基準にしています(判定の補足も含め、
            <a
              href="https://github.com/minarin0179/trpg-gakkyukai/blob/main/src/lib/rules.ts"
              className="underline"
              rel="noopener"
            >
              ソースコードで公開
            </a>
            )
          </li>
          <li>
            特定の単語で機械的に弾くことはしていません(「殺す」「ロスト」などはTRPGの正当な語彙のため)。
            文脈から、その表現が人や集団を貶めるために使われているかを判断します
          </li>
          <li>
            機械の判定なので誤りもあります。導入前に実際の投稿で検証したところ、
            通常の投稿の約4%がフィルターの対象になり、明らかな誤判定は約0.4%でした
          </li>
          <li>
            ネタバレ・宣伝・テーマと関係のない投稿は自動チェックの対象外です
            (文面だけでは見抜きにくいか、投票とパスで十分に沈むため)。削除基準には引き続き含まれます
          </li>
          <li>導入にあわせて、それ以前に投稿されたテーマと意見も、同じ基準で判定し直しています</li>
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">削除基準</h2>
        <p className="text-sm leading-relaxed text-stone-700">
          運営が投稿を削除するのは、通報を受けて確認した、次に該当するものだけです。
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

      <section>
        <h2 className="mb-2 text-base font-semibold">投票のしかた</h2>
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

      <section>
        <h2 className="mb-2 text-base font-semibold">意見マップの見かた</h2>
        <ul className="list-disc pl-5 text-sm leading-relaxed text-stone-700">
          <li>マップの点は参加者です。近くにいる人ほど投票のパターンが似ています</li>
          <li>マップに表示されるには一定数(標準で{MAP_MIN_VOTES}票、意見が少ないテーマではその意見数)の投票が必要です。加えて、投票の傾向がはっきりした参加者から順に表示されるため、参加が少ないうちは一部の人だけが現れます</li>
          <li>投票の傾向が似た参加者は、自動で意見グループ(最大5つ)にまとまります</li>
          <li>立場の違うグループのどれもが賛成した意見は「グループを越えた合意」として表示されます</li>
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">プライバシー</h2>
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

      <section>
        <h2 className="mb-2 text-base font-semibold">透明性 — アルゴリズムの詳細</h2>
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
