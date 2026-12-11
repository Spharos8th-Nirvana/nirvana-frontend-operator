import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import type { TimetableRequestItem } from "@/features/operator/program-timetable/timetable-rules";

type OperatorSession = { accessToken: string };

export type ReplaceTimetableFailure =
  "invalid-timetable" | "invalid" | "not-found" | "unauthorized" | "forbidden" | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

/** 일정표 전체 교체: PUT /api/v1/programs/{programUuid}/timetables (빈 목록이면 비움) */
export async function replaceProgramTimetables(
  session: OperatorSession,
  programUuid: string,
  items: TimetableRequestItem[],
): Promise<{ kind: "ok" } | { kind: ReplaceTimetableFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/programs/${encodeURIComponent(programUuid)}/timetables`,
      requestInit(session, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error("[program] 일정표 교체 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    if (error.status === 400 && error.code === "INVALID_TIMETABLE") {
      return { kind: "invalid-timetable" };
    }
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    return { kind: "unavailable" };
  }
}
