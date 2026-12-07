// セーフフィルターの設定を置く cookie の名前。値が "off" のときだけオフ。
// サーバー側(Server Action)とクライアント側(lib/safe-filter.ts)の両方から使うため、
// React に依存しないこのファイルに置く。next.config.ts の rewrites にも同じ名前を書いている
export const SAFE_FILTER_COOKIE = "gk_safe_filter";
