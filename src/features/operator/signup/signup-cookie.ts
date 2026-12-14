/**
 * 운영자 가입 진행 쿠키 (httpOnly, 서버 키로 암호화)
 * - 가입 진행: 인증한 이메일, 가입 인증 토큰(30분), 이번 가입에서 발급한 증빙 파일 목록
 *   인증 토큰과 증빙 파일 목록을 브라우저 스크립트·주소에 두지 않으려고 쿠키에 담습니다.
 * - 신청 결과: 진행 상태 조회에 쓰는 신청 번호와 상태 토큰
 */
import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import { cookies } from "next/headers";

import { sessionKey } from "@/features/operator/auth/session-token";

const DRAFT_COOKIE = "nirvana_operator_signup";
const STATUS_COOKIE = "nirvana_operator_signup_status";
// Auth 가입 인증 토큰은 30분 유효. 서버 시간 차이를 생각해 1분 일찍 끝냅니다.
const DRAFT_LIFETIME_SECONDS = 29 * 60;
const STATUS_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
const MAX_COOKIE_LENGTH = 3800;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

export type SignupDraftDocument = { mediaUuid: string; extension: string };

export type SignupDraft = {
  email: string;
  verificationToken: string;
  expiresAt: number;
  documents: SignupDraftDocument[];
};

export type SignupStatusTicket = { applicationUuid: string; statusToken: string };

function seal(context: string, data: unknown) {
  const key = sessionKey();
  if (!key) return null;
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce).setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  const value = `v1.${Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString("base64url")}`;
  return value.length <= MAX_COOKIE_LENGTH ? value : null;
}

function open(context: string, value: string | undefined): unknown {
  const key = sessionKey();
  if (!key || !value || value.length > MAX_COOKIE_LENGTH) return null;
  const parts = value.match(/^v1\.([A-Za-z0-9_-]+)$/);
  if (!parts) return null;
  const payload = Buffer.from(parts[1], "base64url");
  if (payload.length <= 28) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, payload.subarray(0, 12))
      .setAAD(Buffer.from(context))
      .setAuthTag(payload.subarray(12, 28));
    return JSON.parse(
      Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8"),
    );
  } catch {
    return null;
  }
}

const isDraftDocument = (value: unknown): value is SignupDraftDocument =>
  Boolean(value) &&
  typeof value === "object" &&
  typeof (value as SignupDraftDocument).mediaUuid === "string" &&
  UUID_PATTERN.test((value as SignupDraftDocument).mediaUuid) &&
  typeof (value as SignupDraftDocument).extension === "string";

export async function readSignupDraft(): Promise<SignupDraft | null> {
  const data = open(
    `${DRAFT_COOKIE}:v1`,
    (await cookies()).get(DRAFT_COOKIE)?.value,
  ) as Partial<SignupDraft> | null;
  if (
    typeof data?.email !== "string" ||
    typeof data.verificationToken !== "string" ||
    !UUID_PATTERN.test(data.verificationToken) ||
    typeof data.expiresAt !== "number" ||
    data.expiresAt <= Date.now() ||
    !Array.isArray(data.documents) ||
    !data.documents.every(isDraftDocument)
  ) {
    return null;
  }
  return {
    email: data.email,
    verificationToken: data.verificationToken,
    expiresAt: data.expiresAt,
    documents: data.documents,
  };
}

/** 새로 인증했을 때 만듭니다. 만료 시각은 인증 시점 기준이라 증빙을 추가해도 늘어나지 않습니다 */
export function createSignupDraft(email: string, verificationToken: string): SignupDraft {
  return {
    email,
    verificationToken,
    expiresAt: Date.now() + DRAFT_LIFETIME_SECONDS * 1000,
    documents: [],
  };
}

export async function saveSignupDraft(draft: SignupDraft) {
  const value = seal(`${DRAFT_COOKIE}:v1`, draft);
  if (!value) return false;
  const maxAge = Math.floor((draft.expiresAt - Date.now()) / 1000);
  if (maxAge <= 0) return false;
  (await cookies()).set(DRAFT_COOKIE, value, { ...cookieOptions, maxAge });
  return true;
}

export async function clearSignupDraft() {
  (await cookies()).set(DRAFT_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

export async function readSignupStatusTicket(): Promise<SignupStatusTicket | null> {
  const data = open(
    `${STATUS_COOKIE}:v1`,
    (await cookies()).get(STATUS_COOKIE)?.value,
  ) as Partial<SignupStatusTicket> | null;
  if (
    typeof data?.applicationUuid !== "string" ||
    !UUID_PATTERN.test(data.applicationUuid) ||
    typeof data.statusToken !== "string" ||
    !UUID_PATTERN.test(data.statusToken)
  ) {
    return null;
  }
  return { applicationUuid: data.applicationUuid, statusToken: data.statusToken };
}

export async function saveSignupStatusTicket(ticket: SignupStatusTicket) {
  const value = seal(`${STATUS_COOKIE}:v1`, ticket);
  if (!value) return false;
  (await cookies()).set(STATUS_COOKIE, value, {
    ...cookieOptions,
    maxAge: STATUS_LIFETIME_SECONDS,
  });
  return true;
}

export async function clearSignupStatusTicket() {
  (await cookies()).set(STATUS_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
