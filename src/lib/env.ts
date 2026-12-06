// 秘密情報の取得。Vercel上(production/preview)では未設定を例外にして、
// テストキーや既定ソルトで「無音で動き続ける」事故を防ぐ。
// ローカル(VERCEL_ENV未設定)では従来どおり開発用の既定値に落ちる。
// 各getterは呼び出し時に評価する(モジュール読み込み時に投げるとビルドが落ちるため)。
// next/headers や node:crypto に依存しない(proxy.ts からも読み込むため)

// Turnstileの公式テストキー(常に成功)。開発中の既定値として使う
export const TURNSTILE_TEST_SECRET = "1x0000000000000000000000000000000AA";

const STRICT =
  process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";

function secret(name: string, devFallback: string | undefined): string | undefined {
  const v = process.env[name];
  if (v) return v;
  if (STRICT) throw new Error(`${name} is not set (VERCEL_ENV=${process.env.VERCEL_ENV})`);
  return devFallback;
}

export function hashSalt(): string {
  return secret("HASH_SALT", "trpg-gakkyukai") as string;
}

export function turnstileSecret(): string {
  return secret("TURNSTILE_SECRET_KEY", TURNSTILE_TEST_SECRET) as string;
}

// Python Function(compute/embed)呼び出し用の内部API鍵。
// cron用シークレットと内部API鍵を分離できるようにする。移行中は CRON_SECRET を流用。
// STRICT環境ではどちらも未設定なら例外(secret() が CRON_SECRET 側で投げる)
export function internalApiKey(): string {
  const dedicated = process.env.INTERNAL_API_KEY;
  if (dedicated) return dedicated;
  return secret("CRON_SECRET", "") as string;
}

// ADMIN_KEY はローカルでは未設定が正常(=管理画面を無効にする)ため undefined を返す
export function adminKey(): string | undefined {
  return secret("ADMIN_KEY", undefined);
}

// X(旧Twitter)への自動投稿の資格情報。4つ揃っているときだけ投稿機能を有効にするため、
// STRICT環境でも未設定を例外にしない(未設定なら週間ダイジェストは下書きの保存までで止まる)。
// 値はここから外へ出さない(ログにも出力しない)
export type XCredentials = {
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessTokenSecret: string;
};

export function xCredentials(): XCredentials | undefined {
  const apiKey = process.env.X_API_KEY;
  const apiSecret = process.env.X_API_SECRET;
  const accessToken = process.env.X_ACCESS_TOKEN;
  const accessTokenSecret = process.env.X_ACCESS_TOKEN_SECRET;
  if (!apiKey || !apiSecret || !accessToken || !accessTokenSecret) return undefined;
  return { apiKey, apiSecret, accessToken, accessTokenSecret };
}

// 投稿の自動チェック(OpenAI Decisions API)の鍵。未設定なら判定を行わず、投稿は
// 「未判定」として通す(日次 cron が鍵の設定後に判定し直す)。チェックが止まっても
// 投稿そのものは止めない方針なので、STRICT環境でも例外にしない
export function openaiApiKey(): string | undefined {
  return process.env.OPENAI_API_KEY || undefined;
}
