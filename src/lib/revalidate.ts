import { revalidatePath } from "next/cache";

// テーマに紐づくISRページをまとめて無効化する。/t/[id]/report(ISR 300s)を
// 忘れると、削除した意見が最大5分レポートに残る
// セーフフィルターをオフにしている人向けの版(/sf-off/t/[id]、lib/safe-filter.ts)も無効化する。
// まだ誰も開いていない版への無効化は印を付けるだけで、生成は起きない
export function revalidateTheme(themeId: string): void {
  revalidatePath(`/t/${themeId}`);
  revalidatePath(`/sf-off/t/${themeId}`);
  revalidatePath(`/sf-off/t/${themeId}/report`);
  revalidatePath(`/t/${themeId}/report`);
}

// テーマ一覧の ISR ページ(新着・人気)をまとめて無効化する。
// テーマの追加・削除、タグの付け外しなど「一覧の中身が変わる」操作の後に呼ぶ。
// 投票数のような数値の更新は60秒の再生成に任せる(呼ばない)。
// タグ絞り込みは ISR ではない(毎回描画)ので対象外
export function revalidateThemeLists(): void {
  revalidatePath("/themes");
  revalidatePath("/themes/active");
}
