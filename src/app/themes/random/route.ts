import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, themes } from "@/db";

// アクティブなテーマからランダムに1つ選んで開く(要望#4575)。
// セーフフィルターの対象は選ばない(行き先を選べない導線なので、設定に関わらず除く)。
// 毎回結果が変わるためキャッシュ不可の動的ルート
export const dynamic = "force-dynamic";

export async function GET() {
  const [t] = await db
    .select({ id: themes.id })
    .from(themes)
    .where(and(eq(themes.status, "active"), ne(themes.moderation, "filtered")))
    .orderBy(sql`random()`)
    .limit(1);
  redirect(t ? `/t/${t.id}` : "/themes");
}
