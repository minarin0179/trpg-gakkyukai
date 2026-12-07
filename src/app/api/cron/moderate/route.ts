import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/admin-auth";
import { moderatePending } from "@/lib/moderation-backfill";

// 判定は1件0.3秒前後で、3並列(TPM 上限のため。moderation-backfill.ts)なら300秒で千件前後まで進む
export const maxDuration = 300;

const LIMIT_DEFAULT = 500;
const LIMIT_MAX = 5000;
// 関数の上限(300秒)より手前で切り上げ、DB更新と再検証の時間を残す
const BUDGET_MS = 240_000;

// 未判定の投稿の自動チェック(仕組みは lib/moderation-backfill.ts)。
// vercel.json の cron で1日1回走る。投稿時は判定できなければ断るので、通常は対象が無い
// (導入前の投稿の取りこぼしを拾う保険として残している)。
// 導入時の一括判定は ?limit= を大きくして手動で叩き、remaining が 0 になるまで繰り返す。
// 認証は他の cron と同じ(Bearer CRON_SECRET を時間一定で突き合わせる)
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || !safeEqual(auth ?? "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const params = new URL(request.url).searchParams;
  const limit = Math.min(
    LIMIT_MAX,
    Math.max(1, Number(params.get("limit") ?? LIMIT_DEFAULT) || LIMIT_DEFAULT),
  );
  const result = await moderatePending(limit, Date.now() + BUDGET_MS);
  console.log(`moderate-pending ${JSON.stringify(result)}`);
  return NextResponse.json(result);
}
