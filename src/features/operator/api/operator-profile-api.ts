import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import type { PasswordChangeValues } from "@/features/operator/profile/validate-profile";

type OperatorSession = { accountId: string; accessToken: string };

export type ProfileApiFailure =
  | "invalid"
  | "wrong-password"
  | "unauthorized"
  | "forbidden"
  | "unavailable";

type NamePayload = { success?: unknown; data?: { name?: unknown } } | null;

function authorizedInit(session: OperatorSession, method: string, body: unknown): RequestInit {
  return {
    method,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  };
}

function toFailure(error: unknown): ProfileApiFailure {
  if (!(error instanceof ApiError)) return "unavailable";
  if (error.status === 400 && error.code === "PASSWORD_MISMATCH") return "wrong-password";
  if (error.status === 400) return "invalid";
  if (error.status === 401) return "unauthorized";
  if (error.status === 403) return "forbidden";
  return "unavailable";
}

/** 이름 변경: PATCH /api/v1/auth/operators/me/name → { name } (앞뒤 공백은 Auth가 지움) */
export async function changeOperatorName(
  session: OperatorSession,
  name: string,
): Promise<{ kind: "ok"; name: string } | { kind: ProfileApiFailure }> {
  try {
    const response = await serverApiRequest<NamePayload>(
      "/api/v1/auth/operators/me/name",
      authorizedInit(session, "PATCH", { name }),
    );
    const saved = response?.data?.name;
    if (response?.success !== true || typeof saved !== "string") return { kind: "unavailable" };
    return { kind: "ok", name: saved };
  } catch (error) {
    return { kind: toFailure(error) };
  }
}

/** 비밀번호 변경: PUT /api/v1/auth/operators/me/password → 204. 지금 세션은 유지되고 다른 기기 세션은 끊깁니다. */
export async function changeOperatorPassword(
  session: OperatorSession,
  values: PasswordChangeValues,
): Promise<{ kind: "ok" } | { kind: ProfileApiFailure }> {
  try {
    await serverApiRequest<void>(
      "/api/v1/auth/operators/me/password",
      authorizedInit(session, "PUT", values),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toFailure(error) };
  }
}