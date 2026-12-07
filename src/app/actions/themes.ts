"use server";

import { and, cosineDistance, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { after } from "next/server";
import { getCache } from "@vercel/functions";
import { nanoid } from "nanoid";
import { db, themes, statements, themeTags } from "@/db";
import { revalidateTheme, revalidateThemeLists } from "@/lib/revalidate";
import { getOrCreateParticipantId, getParticipantId, actorHash } from "@/lib/participant";
import { ipActor } from "@/lib/request";
import { checkAndRecordRate } from "@/lib/rate-limit";
import { embedTexts } from "@/lib/embedding";
import { verifyTurnstile } from "@/lib/turnstile";
import { findContentViolation } from "@/lib/content-filter";
import {
  MODERATION_UNAVAILABLE,
  moderateForPost,
  statementJob,
  themeJob,
  toModerationStatus,
  type Verdict,
} from "@/lib/moderation";
import { normalizeTag } from "@/lib/tags";
import { generateSeeds } from "@/lib/seed-generation";
import { isThemeId } from "@/lib/validate";
import { getNextThemeSuggestion, type OtherTheme } from "@/lib/queries";
import { postNewThemeById } from "@/lib/x-new-themes";
import { SAFE_FILTER_COOKIE } from "@/lib/safe-filter-cookie";
import type { ActionResult, FormState } from "@/lib/action-result";
import {
  THEME_TITLE_MAX,
  THEME_DESCRIPTION_MAX,
  STATEMENT_MAX,
  SEED_STATEMENTS_MAX,
  THEME_SIMILAR_THRESHOLD,
  THEME_SIMILAR_MAX,
  TAGS_PER_THEME,
  RATE_LIMITS,
} from "@/lib/config";

// 埋め込みベクトルに意味の近いactiveテーマを返す(閾値以上のみ、上位N件)
async function similarThemesByVec(vec: number[]): Promise<{ id: string; title: string }[]> {
  const sim = sql<number>`1 - (${cosineDistance(themes.embedding, vec)})`;
  const near = await db
    .select({ id: themes.id, title: themes.title, sim })
    .from(themes)
    .where(and(eq(themes.status, "active"), isNotNull(themes.embedding)))
    .orderBy(desc(sim))
    .limit(THEME_SIMILAR_MAX);
  return near
    .filter((r) => Number(r.sim) >= THEME_SIMILAR_THRESHOLD)
    .map(({ id, title }) => ({ id, title }));
}

// 公開中のテーマにすでに付いているタグ。これらは付いたときに判定済み(導入前のものは一括判定済み)
// なので、テーマ提案やタグ追加で選ばれても判定し直さない
async function existingTags(tags: string[]): Promise<Set<string>> {
  if (tags.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ tag: themeTags.tag })
    .from(themeTags)
    .innerJoin(themes, and(eq(themes.id, themeTags.themeId), eq(themes.status, "active")))
    .where(inArray(themeTags.tag, tags));
  return new Set(rows.map((r) => r.tag));
}

// テーマ提案フォームの「AIで最初の意見を生成」。結果は下書きとして入力欄に入るだけで、
// 投稿時にはほかの初期意見と同じく自動チェックにかかる。
// 費用の乱用はIP単位の上限で抑える。出力は短い文の配列(140字以内×8件)に固定し、
// 入力も題名と説明の長さで制限しているので、汎用のAIとして使っても得るものは小さい
export async function generateSeedsAction(
  rawTitle: string,
  rawDescription: string,
): Promise<{ lines: string[] } | { error: string }> {
  const title = String(rawTitle ?? "").trim();
  const description = String(rawDescription ?? "").trim();
  if (!title) return { error: "先にテーマ(問い)を入力してください" };
  if (title.length > THEME_TITLE_MAX || description.length > THEME_DESCRIPTION_MAX) {
    return { error: "テーマか説明が長すぎます" };
  }
  const rate = await checkAndRecordRate("seed_generate_ip", await ipActor());
  if (!rate.ok) return { error: "この回線からの生成が多すぎます。時間を置いてから試してください" };
  const lines = await generateSeeds({ title, description }, STATEMENT_MAX);
  if (!lines) return { error: "生成に失敗しました。時間を置いて試してください" };
  if (lines.length === 0) {
    return { error: "うまく生成できませんでした。もう一度試すか、手で書いてみてください" };
  }
  return { lines };
}

// テーマ提案フォームの入力中に呼ばれるライブチェック。
// 見つからない・チェックできない・レート超過はすべて空配列(UIは何も出さないだけ)
export async function findSimilarThemesAction(
  rawTitle: string,
): Promise<{ id: string; title: string }[]> {
  const title = String(rawTitle ?? "").trim();
  if (title.length < 5 || title.length > THEME_TITLE_MAX) return [];
  // 公開エンドポイント相当なので、埋め込み計算の乱用をIP単位で抑える
  const rate = await checkAndRecordRate("similar_check", await ipActor());
  if (!rate.ok) return [];
  const vec = (await embedTexts([title]))?.[0] ?? null;
  if (!vec) return [];
  return similarThemesByVec(vec);
}

export async function createThemeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const seedsRaw = String(formData.get("seeds") ?? "").trim();
  const turnstileToken = formData.get("cf-turnstile-response");
  // check: 自動チェックだけ行い、結果を返す(保存しない)。post: 最終確認を経た公開
  const intent = formData.get("intent") === "post" ? "post" : "check";

  if (title.length < 5 || title.length > THEME_TITLE_MAX) {
    return { error: `タイトルは5〜${THEME_TITLE_MAX}文字で入力してください` };
  }
  if (description.length > THEME_DESCRIPTION_MAX) {
    return { error: `説明は${THEME_DESCRIPTION_MAX}文字以内で入力してください` };
  }
  const seeds = seedsRaw
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (seeds.length < 2) {
    return { error: "最初の意見を2つ以上入れてください(1行に1つ)" };
  }
  if (seeds.length > SEED_STATEMENTS_MAX) {
    return { error: `最初の意見は${SEED_STATEMENTS_MAX}個までです` };
  }
  if (seeds.some((s) => s.length > STATEMENT_MAX)) {
    return { error: `意見は1つ${STATEMENT_MAX}文字以内で入力してください` };
  }

  for (const text of [title, description, ...seeds]) {
    const violation = findContentViolation(text);
    if (violation) return { error: violation };
  }

  // 同一タイトルの重複は常に拒否(実データで同名テーマの並立が起きたため)。
  // レート制限より前に置き、差し戻しで枠を消費させない
  const exact = await db
    .select({ id: themes.id })
    .from(themes)
    .where(and(eq(themes.status, "active"), eq(themes.title, title)))
    .limit(1);
  if (exact.length > 0) {
    return { error: "同じタイトルのテーマがすでにあります。検索して参加してみてください" };
  }

  // 自動チェック(テーマ本体・最初の意見・新しいタグ)。提案の上限より前に置き、
  // 書き直すたびに1日3件の枠を消費させない。最終確認後の post でも判定を確かめるが、
  // チェック時の判定は確認票(署名つき)で受け取るので、同じ文面なら API には問い合わせない。
  // 1つでも判定できなかったときと、問い合わせの上限を超えたときは断る
  // (判定なしで通すと、わざと失敗させて判定を飛ばせてしまうため)。
  // タグ(任意)。カンマ区切りで受け取り、正規化して上限まで保存する。
  // 形の不正なタグは黙って捨てる(テーマ公開自体は止めない)
  const tagsRaw = String(formData.get("tags") ?? "");
  const themeTagList = [...new Set(
    tagsRaw
      .split(",")
      .map((t) => normalizeTag(t).tag)
      .filter((t): t is string => !!t),
  )].slice(0, TAGS_PER_THEME);
  const known = await existingTags(themeTagList);
  const newTags = themeTagList.filter((t) => !known.has(t));
  const ctx = { title, description };
  const ip = await ipActor();
  // 上限は実際に問い合わせる件数で数える(確認票の判定を使えたものは数えない)
  const judged = await moderateForPost(
    [themeJob(ctx), ...seeds.map((text) => statementJob(ctx, text)), ...newTags.map((tag) => statementJob(ctx, tag))],
    async (n) => (await checkAndRecordRate("moderation_check", ip, undefined, undefined, n)).ok,
    formData.get("moderationTicket"),
  );
  if (judged === "rate_limited") {
    return { error: "この回線からの投稿の確認が多すぎます。時間を置いてから試してください" };
  }
  if (judged.verdicts.some((v) => v === null)) return { error: MODERATION_UNAVAILABLE };
  const [themeVerdict, ...restVerdicts] = judged.verdicts as Verdict[];
  const seedVerdicts = restVerdicts.slice(0, seeds.length);
  const tagVerdicts = restVerdicts.slice(seeds.length);
  // タグはセーフフィルターで隠せないので、問題なし以外は外してもらう
  const badTags = newTags.flatMap((tag, i) => {
    const v = tagVerdicts[i];
    return v.verdict !== "ok" ? [`「${tag}」(「${v.reasons.join("」「")}」の可能性)`] : [];
  });
  if (badTags.length > 0) {
    return { error: `次のタグは付けられません: ${badTags.join("、")}。外すか別のタグにしてください` };
  }
  const parts = [
    { where: "タイトル・説明", verdict: themeVerdict },
    ...seedVerdicts.map((verdict, i) => ({ where: `最初の意見の${i + 1}つ目`, verdict })),
  ];
  const blocked = parts.filter((p) => p.verdict.verdict === "block");
  if (blocked.length > 0) {
    return {
      error:
        "次の部分は投稿できません: " +
        blocked.map((p) => `${p.where}(「${p.verdict.reasons.join("」「")}」の可能性)`).join("、") +
        "。書き直してください",
    };
  }
  if (intent === "check") {
    const flagged = parts.filter((p) => p.verdict.verdict === "filter");
    return {
      review: {
        items: flagged.map((p) => ({ where: p.where, reasons: p.verdict.reasons })),
        ticket: judged.ticket ?? undefined,
      },
    };
  }

  // bot判定は最終確認後の公開(post)でだけ行う。トークンは使い捨てのため、
  // チェック(check)で消費すると確認画面のあとに取り直しが要るため。
  // チェック側の乱用は moderation_check のIP単位の上限で抑えている。
  // 埋め込み計算(Python関数)とレート制限より前に置き、無償で計算コストを発生させない
  if (!(await verifyTurnstile(typeof turnstileToken === "string" ? turnstileToken : null))) {
    return { error: "bot対策の確認に失敗しました。再読み込みして試してください" };
  }
  const moderationColumns = (v: Verdict) => ({
    moderation: toModerationStatus(v),
    moderationReasons: v.verdict !== "ok" ? v.reasons : null,
    moderatedAt: new Date(),
  });

  const participantId = await getOrCreateParticipantId();
  // cookieを消しても IP 側の制限が残るよう、両方で数える
  for (const actor of [actorHash(participantId), await ipActor()]) {
    const rate = await checkAndRecordRate("theme_create", actor);
    if (!rate.ok) {
      return {
        error: `テーマ提案は1日${RATE_LIMITS.theme_create.max}件までです。明日また提案してください`,
      };
    }
  }

  // 類似テーマは入力中のライブチェック(findSimilarThemesAction)で「表示」するのみ。
  // 送信時のゲート(差し戻して再送信させる)は設けない方針
  // (そこまで入力した時点で投稿意思は固まっており、止める意味が薄いため)。
  // 埋め込みは類似検出・意味検索用にテーマへ保存する
  const titleVec = (await embedTexts([title]))?.[0] ?? null;

  const id = nanoid(12);
  await db.insert(themes).values({
    id,
    title,
    description,
    proposerHash: actorHash(participantId),
    embedding: titleVec, // 取得失敗時はnull(以後の類似検出の対象から外れるだけ)
    ...moderationColumns(themeVerdict),
  });
  // 1行ずつではなく一括INSERTにする。往復回数を減らす(DBとは1クエリ=1往復)
  await db.insert(statements).values(
    seeds.map((text, i) => ({ themeId: id, text, participantId, ...moderationColumns(seedVerdicts[i]) })),
  );

  // タグ(自動チェック済み)。こちらも一括INSERT。往復回数を減らす(DBとは1クエリ=1往復)
  if (themeTagList.length > 0) {
    await db
      .insert(themeTags)
      .values(themeTagList.map((tag) => ({ themeId: id, tag })))
      .onConflictDoNothing();
    // 新しいタグが語彙一覧に出るよう、タグ語彙のキャッシュも落とす
    await getCache()
      .expireTag("tag-vocab")
      .catch(() => {});
  }

  // 新テーマをテーマ一覧のRuntime Cache(60秒)を待たず即時反映する
  await getCache()
    .expireTag("themes-list")
    .catch(() => {});
  // 一覧ページ本体(ISR)も作り直す
  revalidateThemeLists();

  // X への新規テーマ告知。応答(リダイレクト)を待たせないよう after で送る。
  // 失敗分は日次 cron が拾い直す(lib/x-new-themes.ts)。
  // 告知するのは自動チェックで問題なしと判定できたテーマだけ
  if (themeVerdict?.verdict === "ok") after(() => postNewThemeById(id));

  redirect(`/t/${id}`);
}

// テーマにタグを追加する(要望#4580)。誰でも追加可・削除は通報経由のみ。
export async function addThemeTagAction(
  themeId: string,
  rawTag: string,
): Promise<ActionResult<{ id?: number; tag: string }>> {
  if (!isThemeId(themeId)) return { ok: false, error: "不正なリクエストです" };
  const { tag, error } = normalizeTag(rawTag);
  // normalizeTagはtagが無いとき必ず理由を返すが、型上はundefinedを取り得る
  if (!tag) return { ok: false, error: error ?? "追加できませんでした" };

  const [theme] = await db
    .select({ status: themes.status, title: themes.title, description: themes.description })
    .from(themes)
    .where(eq(themes.id, themeId));
  if (!theme || theme.status !== "active") return { ok: false, error: "テーマが見つかりません" };

  const [{ n: tagCount }] = await db
    .select({ n: count() })
    .from(themeTags)
    .where(eq(themeTags.themeId, themeId));
  if (tagCount >= TAGS_PER_THEME) {
    return { ok: false, error: `タグは1テーマに${TAGS_PER_THEME}個までです` };
  }

  // 表記だけ違う同名タグ(大文字小文字)を弾く
  const [dup] = await db
    .select({ id: themeTags.id })
    .from(themeTags)
    .where(and(eq(themeTags.themeId, themeId), sql`lower(${themeTags.tag}) = lower(${tag})`))
    .limit(1);
  if (dup) return { ok: false, error: "同じタグがすでに付いています" };

  // 自動チェック。タグはセーフフィルターで隠せないので、問題なし以外は追加しない。
  // 判定できなかったときと上限超過は断る(statements.ts と同じ理由)。
  // ほかの公開中のテーマにすでに付いているタグは判定済みなので、問い合わせない
  if (!(await existingTags([tag])).has(tag)) {
    const ip = await ipActor();
    const judged = await moderateForPost(
      [statementJob({ title: theme.title, description: theme.description }, tag)],
      async (n) => (await checkAndRecordRate("moderation_check", ip, undefined, undefined, n)).ok,
      null, // タグの追加は1往復なので確認票は使わない
    );
    if (judged === "rate_limited") {
      return { ok: false, error: "この回線からの投稿の確認が多すぎます。時間を置いてから試してください" };
    }
    const [verdict] = judged.verdicts;
    if (!verdict) return { ok: false, error: MODERATION_UNAVAILABLE };
    if (verdict.verdict !== "ok") {
      return {
        ok: false,
        error: `このタグは追加できません(「${verdict.reasons.join("」「")}」に当たる可能性があると判定されました)`,
      };
    }
  }

  const participantId = await getOrCreateParticipantId();
  const rate = await checkAndRecordRate("tag_add", actorHash(participantId), undefined, themeId);
  if (!rate.ok) {
    return { ok: false, error: `タグの追加は1日${RATE_LIMITS.tag_add.max}回までです` };
  }
  const ipRate = await checkAndRecordRate("tag_add_ip", await ipActor(), undefined, themeId);
  if (!ipRate.ok) return { ok: false, error: "この回線からのタグ追加が多すぎます。時間を置いてください" };

  const [row] = await db
    .insert(themeTags)
    .values({ themeId, tag })
    .onConflictDoNothing()
    .returning({ id: themeTags.id });
  // タグ語彙・一覧カードのタグはRuntime Cacheに載っているので即時に無効化する
  await getCache()
    .expireTag("tag-vocab")
    .catch(() => {});
  // ページはISRキャッシュのため、表示の即時更新はクライアント側で行う
  // (revalidateThemeは他の閲覧者向けのキャッシュ更新)。
  // 一覧のカードのタグとタグ絞り込みの結果も変わるので一覧側も作り直す
  revalidateTheme(themeId);
  revalidateThemeLists();
  return { ok: true, data: { id: row?.id, tag } };
}

// 投票を終えた画面から呼ぶ「次のテーマ」の提示(読み取りのみ)。
// 「関連・注目・おまかせ」の3枠のうち、先に埋まった枠のものを1件だけ返す
// (どの枠かは reason に入れて渡し、画面側で見出しを出し分ける)。
// cookieが無い訪問者にも出す(その場合は未参加の除外が効かないだけ)。
// 候補が無ければ null を返し、UIは一覧への導線だけを出す
export async function suggestNextThemeAction(
  themeId: string,
): Promise<ActionResult<OtherTheme | null>> {
  if (!isThemeId(themeId)) return { ok: false, error: "不正なリクエストです" };
  const participantId = await getParticipantId();
  // セーフフィルターをオフにしている人には、対象のテーマも候補に入れる
  const safeFilterOff = (await cookies()).get(SAFE_FILTER_COOKIE)?.value === "off";
  const next = await getNextThemeSuggestion(themeId, participantId, { includeFiltered: safeFilterOff });
  return { ok: true, data: next };
}
