/** 운영자 세션과 로그아웃에 필요한 갱신·접근 토큰을 서버 키로 암호화합니다. */
import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const OPERATOR_SESSION_COOKIE = "nirvana_operator_session";

const accountIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const maxCookieLength = 3800;
const cookieContext = Buffer.from(`${OPERATOR_SESSION_COOKIE}:v1`);

type OperatorSession = {
  expiresAt: number;
  accountId: string;
  accessToken: string;
  refreshToken: string;
};

/** 운영자 쿠키 암호화 키. 가입 진행 쿠키도 같은 키를 씁니다(용도는 AAD로 나눔) */
export function sessionKey() {
  const value = process.env.OPERATOR_SESSION_SECRET;
  if (!value || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const key = Buffer.from(value, "base64url");
  return key.length >= 32 ? createHash("sha256").update(key).digest() : null;
}

export function isOperatorSessionConfigured() {
  return sessionKey() !== null;
}

export function createOperatorSessionToken(
  accountId: string,
  expiresIn: number,
  refreshToken: string,
  accessToken: string,
) {
  const key = sessionKey();
  const lifetime = expiresIn * 1000;
  const expiresAt = Date.now() + lifetime;
  if (
    !key ||
    !accountIdPattern.test(accountId) ||
    !refreshToken ||
    !accessToken ||
    !Number.isSafeInteger(expiresIn) ||
    expiresIn <= 0 ||
    !Number.isSafeInteger(expiresAt)
  ) {
    return null;
  }
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce).setAAD(cookieContext);
  const payload = JSON.stringify({ accountId, expiresAt, refreshToken, accessToken });
  const encrypted = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const cookie = `v1.${Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString("base64url")}`;
  return cookie.length <= maxCookieLength ? { cookie } : null;
}

export function verifyOperatorSessionToken(cookie: string | undefined): OperatorSession | null {
  const key = sessionKey();
  if (!key || !cookie || cookie.length > maxCookieLength) return null;
  const parts = cookie.match(/^v1\.([A-Za-z0-9_-]+)$/);
  if (!parts) return null;
  const payload = Buffer.from(parts[1], "base64url");
  if (payload.length <= 28 || payload.toString("base64url") !== parts[1]) return null;

  try {
    const decipher = createDecipheriv("aes-256-gcm", key, payload.subarray(0, 12))
      .setAAD(cookieContext)
      .setAuthTag(payload.subarray(12, 28));
    const data = JSON.parse(
      Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8"),
    ) as Partial<OperatorSession> | null;
    if (
      typeof data?.accountId !== "string" ||
      !accountIdPattern.test(data.accountId) ||
      typeof data.accessToken !== "string" ||
      !data.accessToken ||
      typeof data.refreshToken !== "string" ||
      !data.refreshToken ||
      typeof data.expiresAt !== "number" ||
      !Number.isSafeInteger(data.expiresAt) ||
      data.expiresAt <= Date.now()
    ) {
      return null;
    }
    return {
      accountId: data.accountId,
      expiresAt: data.expiresAt,
      refreshToken: data.refreshToken,
      accessToken: data.accessToken,
    };
  } catch {
    return null;
  }
}
