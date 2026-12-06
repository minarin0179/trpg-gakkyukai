"use client";

// セーフフィルター(既定でオン)。自動チェックでフィルターの対象になった投稿
// (moderation = 'filtered')を、オンの間は表示しない。
// 「このテーマを表示しない」(hidden-themes.ts)と同じく自分の端末だけの設定。
// 投票の集計や意見マップの計算には一切影響しない。
//
// 設定は cookie に置く。オフの人には、テーマページなどをオフ用に描いたページを返すため
// (next.config.ts の rewrites が cookie を見て /sf-off/… へ振り分ける。URL は変わらない)。
// ページはキャッシュ(ISR)で全員に同じものを配っているので、サーバーは描画時に cookie を
// 読めない。振り分けを CDN の入口に任せることで、オン用・オフ用それぞれをキャッシュできる。
// cookie を消すと既定のオンに戻る。

import { createContext, useContext, useSyncExternalStore } from "react";
import { SAFE_FILTER_COOKIE } from "./safe-filter-cookie";
const EVENT = "gk-safe-filter";
const MAX_AGE_SEC = 60 * 60 * 24 * 400; // ブラウザの上限(400日)。切り替えるたびに延びる

// オン用・オフ用に描き分けているページ。切り替えたらページごと読み込み直す
// (表示中のページと、ブラウザが先読みしたページを、新しい設定の版に取り替えるため)
const VARIANT_PATH = /^\/(t\/[^/]+(\/report)?\/?)?$/; // トップ・テーマページ・結果レポート

// 保存値の解釈(テスト対象)。明示的に "off" にしたときだけオフ
export function parseSafeFilter(raw: string | null): boolean {
  return raw !== "off";
}

function readCookie(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${SAFE_FILTER_COOKIE}=([^;]*)`));
  return m ? m[1] : null;
}

function getSnapshot(): boolean {
  try {
    return parseSafeFilter(readCookie());
  } catch {
    return true;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

// サーバー描画時(とハイドレーション時)に使う値。オン用・オフ用に描き分けたページは
// SafeFilterServerValue でその版の値を渡す。それ以外のページは既定のオンとして描き、
// オフにしている人には、クライアントで読み込んだ時点で対象が現れる
export const SafeFilterServerContext = createContext(true);

export function useSafeFilter(): boolean {
  const serverValue = useContext(SafeFilterServerContext);
  return useSyncExternalStore(subscribe, getSnapshot, () => serverValue);
}

export function setSafeFilter(on: boolean) {
  document.cookie = on
    ? `${SAFE_FILTER_COOKIE}=; path=/; max-age=0; samesite=lax`
    : `${SAFE_FILTER_COOKIE}=off; path=/; max-age=${MAX_AGE_SEC}; samesite=lax`;
  window.dispatchEvent(new Event(EVENT));
  if (VARIANT_PATH.test(location.pathname)) location.reload();
}
