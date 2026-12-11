import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";

type OperatorSession = { accessToken: string };

export type ProgramSaleStatus = "ACTIVE" | "SUSPENDED";

export type ChangeStatusFailure =
  | "image-required"
  | "admin-suspended"
  | "ongoing-bookings"
  | "invalid"
  | "not-found"
  | "unauthorized"
  | "forbidden"
  | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const failureByCode: Record<string, ChangeStatusFailure> = {
  PROGRAM_IMAGE_REQUIRED: "image-required",
  PROGRAM_ADMIN_SUSPENDED: "admin-suspended",
  PROGRAM_HAS_ONGOING_BOOKINGS: "ongoing-bookings",
};

/** 판매 시작 · 중지: PATCH /api/v1/programs/{programUuid}/status */
export async function changeProgramStatus(
  session: OperatorSession,
  programUuid: string,
  status: ProgramSaleStatus,
): Promise<{ kind: "ok" } | { kind: ChangeStatusFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/programs/${encodeURIComponent(programUuid)}/status`,
      requestInit(session, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    const known = error.code ? failureByCode[error.code] : undefined;
    if (known) return { kind: known };
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    console.error("[program] 판매 상태 변경 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    return { kind: "unavailable" };
  }
}
