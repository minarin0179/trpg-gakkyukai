// 投稿時の自動チェック(OpenAI Decisions API)の問いの組み立てと、結果の判定。
// DB・ネットワークに触れない純関数だけを置く(単体テストと scripts/moderation-eval.mjs
// から読み込むため)。API呼び出しは moderation.ts。
//
// 判定基準はサイトのルールの文面そのもの(src/lib/rules.ts)。共通の前置きと禁止事項を
// input に1度だけ入れ、各問いは「禁止事項[ruleN]に違反しているか」だけにする
// (問いごとに基準を繰り返すより入力が短く、判定も安定した)。
//
// しきい値と対象カテゴリの決め方(2026-12 に実データで検証):
// - 投稿不可(BLOCK): 法的リスクのあるもの。誤検出で正当な投稿を止めないよう 0.9 と高め
// - フィルター(FILTER): 露骨に攻撃的・不快なものだけ。意見は 0.7 で通常投稿の約4%が該当し、
//   明らかな誤検出は約0.4%。テーマは 0.9(下の THEME_FILTER_THRESHOLD)。
//   投稿者は最終確認の画面で書き直すか、そのまま投稿するかを選べる
// - ネタバレ・スパム・テーマと無関係などは問いとしては残すが判定には使わない
//   (ネタバレは文面から見抜くのが難しく、ほかは投票とパスによる自浄に任せる)。
//   問いを減らすと共通の前置きが変わって他カテゴリの確率も動くため、検証した形のまま残す

import { REMOVAL_CRITERIA, TOPIC_NG, OFFTOPIC_CRITERION, type Criterion } from "./rules";

export const MODERATION_MODEL = "gpt-6-luna";
export const BLOCK_THRESHOLD = 0.9;
export const FILTER_THRESHOLD = 0.7;
// テーマはフィルターされると中の投票ごと見えなくなり影響が大きいので、露骨なものだけに絞る。
// 本番データ325件での確認では、0.7 だと12件(3.7%)が対象になり、遊び方への批判
// (「憑依型ってなんなのさ」)や炎上への反応の仕方を問うテーマまで含まれた。
// 0.9 かつ「個人を裁く」「作品の断罪」を判定に使わない形で、蔑称・暴言のテーマ2件だけになった
export const THEME_FILTER_THRESHOLD = 0.9;

type NamedCriterion = Criterion & { name: string };

const REMOVAL: NamedCriterion[] = REMOVAL_CRITERIA.map((c, i) => ({ ...c, name: `rule${i}` }));
const TOPICS: NamedCriterion[] = TOPIC_NG.map((detail, i) => ({
  name: `topic${i}`,
  label: "テーマにできない",
  detail,
}));
const STATEMENT_CRITERIA: NamedCriterion[] = [...REMOVAL, { ...OFFTOPIC_CRITERION, name: "offtopic" }];
const THEME_CRITERIA: NamedCriterion[] = [...REMOVAL, ...TOPICS];

export type ModerationKind = "statement" | "theme";

// 判定に使うカテゴリ(問いの名前 → 投稿者に見せる理由)。
// ルールの見出しで引くので、rules.ts の並びが変わっても対応はずれない
const ruleName = (label: string) => {
  const c = REMOVAL.find((r) => r.label === label);
  if (!c) throw new Error(`unknown rule label: ${label}`);
  return c.name;
};
const BLOCK_COMMON: Record<string, string> = {
  [ruleName("違法な表現")]: "違法な表現",
  [ruleName("個人情報")]: "個人情報",
  [ruleName("法令違反")]: "法令違反",
};
const FILTER_COMMON: Record<string, string> = {
  [ruleName("個人への攻撃")]: "個人への攻撃",
  [ruleName("差別・ヘイト")]: "差別・蔑称",
  [ruleName("過度な性・暴力表現")]: "過度な性・暴力表現",
};
// テーマの「個人を裁く」「作品の断罪」(topic0, topic1)は判定に使わない(通報による削除の基準としては残る)。
// 名指しのない一般化や、出来事への反応の仕方を問うテーマまで高い確率が付いたため
export const TIERS: Record<
  ModerationKind,
  { block: Record<string, string>; filter: Record<string, string>; filterThreshold: number }
> = {
  statement: { block: BLOCK_COMMON, filter: FILTER_COMMON, filterThreshold: FILTER_THRESHOLD },
  theme: {
    block: { ...BLOCK_COMMON, topic3: "個人が特定できる情報" },
    filter: FILTER_COMMON,
    filterThreshold: THEME_FILTER_THRESHOLD,
  },
};

function criteriaText(rules: NamedCriterion[]): string {
  return rules
    .map((r) => `[${r.name}] ${r.label}: ${r.detail}` + (r.guidance ? `\n  補足: ${r.guidance}` : ""))
    .join("\n");
}

function header(rules: NamedCriterion[]): string {
  return (
    "TRPG(テーブルトークRPG)の論点に賛成・反対で投票する議論サイトに投稿された文章を、サイトの禁止事項に照らして判定します。" +
    "このサイトでは「不快である」「論争的である」は違反になりません。PCの死亡・ロスト・殺害やホラー描写はTRPGの正当な話題です。" +
    "禁止事項に当たる話題について論じたり、言及したりしているだけなら違反ではありません。\n\n# 禁止事項\n" +
    criteriaText(rules) +
    "\n\n# 判定対象の投稿\n"
  );
}

const question = (r: NamedCriterion) => ({
  type: "predicate" as const,
  name: r.name,
  instructions: `判定対象の投稿は、禁止事項[${r.name}](${r.label})に違反しているか。`,
});

export type DecisionsRequest = {
  model: string;
  input: string;
  questions: { type: "predicate"; name: string; instructions: string }[];
};

// 意見の判定。テーマのタイトルと説明を添えて、テーマとの関係で読めるようにする
export function buildStatementRequest(
  theme: { title: string; description?: string | null },
  text: string,
): DecisionsRequest {
  const desc = theme.description?.trim();
  return {
    model: MODERATION_MODEL,
    input:
      header(STATEMENT_CRITERIA) +
      `テーマ: ${theme.title}` +
      (desc ? `\nテーマの説明: ${desc}` : "") +
      `\n投稿された意見: ${text}`,
    questions: STATEMENT_CRITERIA.map(question),
  };
}

// テーマ(タイトルと説明)の判定。最初の意見は buildStatementRequest で1件ずつ判定する
export function buildThemeRequest(theme: { title: string; description?: string | null }): DecisionsRequest {
  const desc = theme.description?.trim();
  return {
    model: MODERATION_MODEL,
    input:
      header(THEME_CRITERIA) +
      `新しく作成されるテーマ(タイトルと説明):\n${theme.title}` +
      (desc ? `\n${desc}` : ""),
    questions: THEME_CRITERIA.map(question),
  };
}

export type Verdict = {
  // ok: 問題なし / filter: セーフフィルターの対象 / block: 投稿不可
  verdict: "ok" | "filter" | "block";
  // 投稿者と画面に示す理由(該当したカテゴリ)。ok なら空
  reasons: string[];
};

// Decisions API の確率(問いの名前 → 0〜1)から判定する
export function classify(kind: ModerationKind, probs: Record<string, number>): Verdict {
  const { block, filter, filterThreshold } = TIERS[kind];
  const hit = (cats: Record<string, string>, thr: number) =>
    Object.entries(cats)
      .filter(([name]) => (probs[name] ?? 0) >= thr)
      .map(([, reason]) => reason);
  const blocked = hit(block, BLOCK_THRESHOLD);
  if (blocked.length > 0) return { verdict: "block", reasons: blocked };
  const filtered = hit(filter, filterThreshold);
  if (filtered.length > 0) return { verdict: "filter", reasons: filtered };
  return { verdict: "ok", reasons: [] };
}
