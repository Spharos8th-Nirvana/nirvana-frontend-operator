/**
 * 운영자 가입 API (Auth). 가입 전이라 로그인 토큰 없이 부릅니다.
 * - 가입 이메일 인증: 일반 회원과 같은 API, accountType: OPERATOR
 * - 가입 신청: POST /api/v1/auth/operators/signup (202)
 * - 진행 상태: GET /api/v1/auth/operators/signup/{applicationUuid} + X-Signup-Status-Token
 */
import "server-only";

import {
  ApiError,
  BackendConfigurationError,
  serverApiRequest,
} from "@/services/api/server-api-client";

import type { DocumentMimeType, RegistrationType } from "../signup/signup-rules";

export const signupApplicationStatuses = [
  "PENDING_DOCUMENT",
  "PENDING_REVIEW_SUBMISSION",
  "PENDING_REVIEW",
  "DOCUMENT_FAILED",
  "REVIEW_SUBMISSION_FAILED",
  "APPROVED",
  "REJECTED",
] as const;

export type SignupApplicationStatus = (typeof signupApplicationStatuses)[number];

const isStatus = (value: unknown): value is SignupApplicationStatus =>
  signupApplicationStatuses.includes(value as SignupApplicationStatus);

export type OwnerSignupDocument = {
  mediaUuid: string;
  storageKey: string;
  originalFileName: string;
  mimeType: DocumentMimeType;
  fileSize: number;
};

export type OwnerSignupBody = {
  email: string;
  password: string;
  passwordConfirmation: string;
  verificationToken: string;
  name: string;
  requiredTermsAgreed: true;
  registrationType: RegistrationType;
  registrationNumber: string;
  businessName: string;
  representativeName: string;
  openingDate: string;
  documents: OwnerSignupDocument[];
};

function postJson<T>(path: string, body: unknown) {
  return serverApiRequest<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

function logFailure(scope: string, error: unknown) {
  if (error instanceof ApiError) console.warn(`[operator-signup] ${scope}`, error.status);
  else if (error instanceof BackendConfigurationError) {
    console.warn(`[operator-signup] ${scope} gateway-configuration-invalid`);
  } else console.warn(`[operator-signup] ${scope} request-failed`);
}

export async function sendOperatorSignupCode(email: string) {
  try {
    await postJson<void>("/api/v1/auth/signup/email-verification/send", {
      email,
      accountType: "OPERATOR",
    });
    return { kind: "sent" } as const;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "EMAIL_ALREADY_USED") return { kind: "email-used" } as const;
      if (error.status === 429) return { kind: "too-soon" } as const;
      if (error.status === 400) return { kind: "invalid" } as const;
    }
    logFailure("send-code", error);
    return { kind: "unavailable" } as const;
  }
}

export async function verifyOperatorSignupCode(email: string, code: string) {
  try {
    const body = await postJson<{ data?: { verificationToken?: unknown } } | null>(
      "/api/v1/auth/signup/email-verification/verify",
      { email, code, accountType: "OPERATOR" },
    );
    const token = body?.data?.verificationToken;
    if (typeof token !== "string" || !token) {
      console.warn("[operator-signup] verify-code invalid-response");
      return { kind: "unavailable" } as const;
    }
    return { kind: "verified", verificationToken: token } as const;
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return { kind: "invalid-code" } as const;
    logFailure("verify-code", error);
    return { kind: "unavailable" } as const;
  }
}

export async function submitOwnerSignup(body: OwnerSignupBody) {
  try {
    const response = await postJson<{
      data?: { applicationUuid?: unknown; statusToken?: unknown; status?: unknown };
    } | null>("/api/v1/auth/operators/signup", body);
    const data = response?.data;
    if (
      typeof data?.applicationUuid !== "string" ||
      typeof data.statusToken !== "string" ||
      !isStatus(data.status)
    ) {
      console.warn("[operator-signup] submit invalid-response");
      return { kind: "unavailable" } as const;
    }
    return {
      kind: "submitted",
      applicationUuid: data.applicationUuid,
      statusToken: data.statusToken,
    } as const;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "EMAIL_ALREADY_USED") return { kind: "email-used" } as const;
      if (error.code === "INVALID_EMAIL_VERIFICATION_TOKEN") return { kind: "expired" } as const;
      if (error.status === 400) {
        return { kind: "invalid", fieldErrors: error.fieldErrors } as const;
      }
    }
    logFailure("submit", error);
    return { kind: "unavailable" } as const;
  }
}

export async function getOwnerSignupProgress(applicationUuid: string, statusToken: string) {
  try {
    const response = await serverApiRequest<{
      data?: { status?: unknown; reasonCode?: unknown };
    } | null>(`/api/v1/auth/operators/signup/${encodeURIComponent(applicationUuid)}`, {
      headers: { "X-Signup-Status-Token": statusToken },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const status = response?.data?.status;
    if (!isStatus(status)) {
      console.warn("[operator-signup] progress invalid-response");
      return { kind: "unavailable" } as const;
    }
    return { kind: "found", status } as const;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
      return { kind: "not-found" } as const;
    }
    logFailure("progress", error);
    return { kind: "unavailable" } as const;
  }
}
