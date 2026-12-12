import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import type { TempleStatus } from "@/features/operator/api/operator-temple-api";

type OperatorSession = { accessToken: string };

export type ChangeTempleStatusFailure =
  | "invalid-transition"
  | "on-sale-programs"
  | "active-bookings"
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

const failureByCode: Record<string, ChangeTempleStatusFailure> = {
  INVALID_TEMPLE_STATUS_TRANSITION: "invalid-transition",
  TEMPLE_HAS_ON_SALE_PROGRAMS: "on-sale-programs",
  TEMPLE_HAS_ACTIVE_BOOKINGS: "active-bookings",
};

/** 사찰 운영 상태 바꾸기: PATCH /api/v1/temples/{templeUuid}/status */
export async function changeTempleStatus(
  session: OperatorSession,
  templeUuid: string,
  status: TempleStatus,
  reason: string | null,
): Promise<{ kind: "ok" } | { kind: ChangeTempleStatusFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/temples/${encodeURIComponent(templeUuid)}/status`,
      requestInit(session, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reason ? { status, reason } : { status }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error("[temple] 사찰 상태 변경 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    const byCode = error.code ? failureByCode[error.code] : undefined;
    if (byCode) return { kind: byCode };
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    return { kind: "unavailable" };
  }
}
