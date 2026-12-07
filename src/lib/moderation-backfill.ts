// 未判定(moderation = 'pending')の投稿をまとめて判定する。対象は次の2つ:
// - 自動チェックの導入前からある投稿(導入時に一括で判定し直す)
// - そのほか未判定のまま残ったもの(投稿時は判定できなければ断るので、通常は無い)
// 日次 cron(/api/cron/moderate)から呼ぶ。基準は投稿時と同じ(moderation-prompt.ts)。
//
// 過去の投稿で「投稿不可」に当たるもの(法的リスクのある区分)は、投稿済みのため
// 止めることはできないので、セーフフィルターの対象にしたうえで、自動チェックからの通報として
// 管理ページの通報キューに入れ、運営に通知する(確認と削除は通常の通報と同じ手順で行う)。
import { getCache } from "@vercel/functions";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, themes, statements, reports } from "@/db";
import { moderateStatement, moderateTheme, type Verdict } from "./moderation";
import { notifyAdmin } from "./notify";
import { revalidateTheme, revalidateThemeLists } from "./revalidate";

// OpenAI の分あたりトークン上限(TPM)に当たらない並列数(1件約3,000トークン、8並列だと上限を超えた)
const CONCURRENCY = 3;

export type BackfillResult = {
  checked: number;
  filtered: number;
  blockLevel: number;
  failed: number;
  remaining: number;
};

type Job =
  | { kind: "theme"; id: string; themeId: string; title: string; description: string }
  | { kind: "statement"; id: number; themeId: string; title: string; description: string; text: string };

function columnsFor(v: Verdict) {
  return {
    moderation: v.verdict === "ok" ? ("ok" as const) : ("filtered" as const),
    moderationReasons: v.verdict === "ok" ? null : v.reasons,
    moderatedAt: new Date(),
  };
}

async function countPending(): Promise<number> {
  const [row] = await db.execute<{ n: number }>(sql`
    select
      (select count(*) from themes where status = 'active' and moderation = 'pending')::int +
      (select count(*) from statements s join themes t on t.id = s.theme_id
        where s.status = 'visible' and t.status = 'active' and s.moderation = 'pending')::int as n
  `);
  return Number(row?.n ?? 0);
}

// limit 件まで判定する。deadline(ms時刻)を過ぎたら途中でも切り上げる
export async function moderatePending(limit: number, deadline: number): Promise<BackfillResult> {
  // テーマを先に(一覧と告知に効くため)、残りの枠で意見を古い順に
  const themeRows = await db
    .select({ id: themes.id, title: themes.title, description: themes.description })
    .from(themes)
    .where(and(eq(themes.status, "active"), eq(themes.moderation, "pending")))
    .orderBy(asc(themes.createdAt))
    .limit(limit);
  const stmtRows =
    themeRows.length < limit
      ? await db
          .select({
            id: statements.id,
            text: statements.text,
            themeId: themes.id,
            title: themes.title,
            description: themes.description,
          })
          .from(statements)
          .innerJoin(themes, eq(themes.id, statements.themeId))
          .where(
            and(
              eq(statements.status, "visible"),
              eq(themes.status, "active"),
              eq(statements.moderation, "pending"),
            ),
          )
          .orderBy(asc(statements.id))
          .limit(limit - themeRows.length)
      : [];
  const jobs: Job[] = [
    ...themeRows.map((t) => ({ kind: "theme" as const, id: t.id, themeId: t.id, title: t.title, description: t.description })),
    ...stmtRows.map((s) => ({ kind: "statement" as const, ...s })),
  ];

  let checked = 0;
  let filtered = 0;
  let blockLevel = 0;
  let failed = 0;
  const touchedThemes = new Set<string>();

  for (let i = 0; i < jobs.length; i += CONCURRENCY) {
    if (Date.now() > deadline) break;
    const chunk = jobs.slice(i, i + CONCURRENCY);
    const verdicts = await Promise.all(
      chunk.map((j) =>
        j.kind === "theme"
          ? moderateTheme({ title: j.title, description: j.description })
          : moderateStatement({ title: j.title, description: j.description }, j.text),
      ),
    );
    for (const [k, v] of verdicts.entries()) {
      const j = chunk[k];
      if (!v) {
        failed++;
        continue;
      }
      checked++;
      if (v.verdict !== "ok") {
        filtered++;
        touchedThemes.add(j.themeId);
        if (v.verdict === "block") blockLevel++;
      }
      if (v.verdict === "block") {
        await db.insert(reports).values({
          targetType: j.kind,
          targetId: String(j.id),
          reason: `【自動チェック】投稿不可に当たる可能性(${v.reasons.join("・")})`,
        });
      }
      if (j.kind === "theme") {
        await db.update(themes).set(columnsFor(v)).where(eq(themes.id, j.id));
      } else {
        await db.update(statements).set(columnsFor(v)).where(eq(statements.id, j.id));
      }
    }
    // 判定APIに届かない状態(鍵の未設定・障害)なら、残りを叩き続けずに打ち切る
    if (verdicts.every((v) => v === null)) break;
  }

  // フィルター対象が増えたテーマのページと一覧を作り直す
  for (const themeId of touchedThemes) revalidateTheme(themeId);
  if (touchedThemes.size > 0) {
    revalidateThemeLists();
    await getCache()
      .expireTag("themes-list")
      .catch(() => {});
  }
  if (blockLevel > 0) {
    // 通知には投稿内容を含めない(notify.ts の方針)。中身は DB で確認する
    await notifyAdmin(
      `🔔 自動チェック: 既存の投稿のうち${blockLevel}件が「投稿不可」相当(違法な表現・個人情報・法令違反)と判定されました。セーフフィルターの対象にし、通報として管理ページに追加しました。確認してください`,
    );
  }

  return { checked, filtered, blockLevel, failed, remaining: await countPending() };
}
