// セーフフィルター(既定でオン)。自動チェックでフィルターの対象になった投稿
// (moderation = 'filtered')を、オンの間は表示しない。
// 「このテーマを表示しない」(hidden-themes.ts)と同じく自分の端末だけの設定で、
// サーバーには送らない(投票の集計や意見マップには一切影響しない)。
// cookie やサイトデータを消すと既定のオンに戻る。

import { useSyncExternalStore } from "react";

export const SAFE_FILTER_KEY = "gk_safe_filter";
const EVENT = "gk-safe-filter";

// 保存値の解釈(テスト対象)。明示的に "off" にしたときだけオフ
export function parseSafeFilter(raw: string | null): boolean {
  return raw !== "off";
}

function getSnapshot(): boolean {
  try {
    return parseSafeFilter(localStorage.getItem(SAFE_FILTER_KEY));
  } catch {
    return true; // localStorage が使えない環境では既定のオン
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // 別タブでの変更にも追従
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// サーバー描画とハイドレーション時はオン(=フィルター対象を出さない)として描く。
// オフにしている人には、クライアントで読み込んだ時点で現れる
export function useSafeFilter(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}

export function setSafeFilter(on: boolean) {
  try {
    if (on) localStorage.removeItem(SAFE_FILTER_KEY);
    else localStorage.setItem(SAFE_FILTER_KEY, "off");
  } catch {
    // 保存できない環境では切り替わらない(壊れはしない)
  }
  window.dispatchEvent(new Event(EVENT));
}
