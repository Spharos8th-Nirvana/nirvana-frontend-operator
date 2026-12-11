import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";

type OperatorSession = { accessToken: string };

export type DeleteProgramFailure =
  "has-schedules" | "not-found" | "unauthorized" | "forbidden" | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

/**
 * 프로그램 삭제: DELETE /api/v1/programs/{programUuid} (성공 204)
 * 백엔드가 조건에 따라 행째 지우거나 판매 중지(SUSPENDED)로 남깁니다. 응답만으로는 어느 쪽인지 알 수 없습니다.
 */
export async function deleteProgram(
  session: OperatorSession,
  programUuid: string,
): Promise<{ kind: "ok" } | { kind: DeleteProgramFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/programs/${encodeURIComponent(programUuid)}`,
      requestInit(session, { method: "DELETE" }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error("[program] 프로그램 삭제 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    if (error.status === 409 && error.code === "PROGRAM_HAS_SCHEDULES") {
      return { kind: "has-schedules" };
    }
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    return { kind: "unavailable" };
  }
}
