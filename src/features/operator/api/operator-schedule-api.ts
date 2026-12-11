import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import {
  toCreateScheduleBody,
  toRecurringScheduleBody,
  type RepeatValues,
  type ScheduleFormValues,
} from "@/features/operator/schedule/schedule-form";

type OperatorSession = { accessToken: string };

export type ProgramImage = { mediaUuid: string; mediaUrl: string; thumbnailed: boolean };

/** 일정표 한 줄. 시각은 한국 시각 "HH:mm" */
export type ProgramTimetableItem = {
  dayNo: number;
  startTime: string;
  endTime: string;
  title: string;
  description: string | null;
};

/** 프로그램 상세 중 회차 · 사진 화면에 필요한 것만 */
export type ManagedProgram = {
  programUuid: string;
  name: string;
  category: string;
  status: "ACTIVE" | "SUSPENDED";
  nights: number;
  startDate: string | null;
  endDate: string | null;
  images: ProgramImage[];
  /** 서버가 일차 → 시작 시각 순으로 줍니다 */
  timetables: ProgramTimetableItem[];
  adminSuspended: boolean;
};

export type ManagedProgramResult =
  | { kind: "ok"; program: ManagedProgram }
  | { kind: "not-found" | "unauthorized" | "forbidden" | "unavailable" };

export type ScheduleStatus = "ACTIVE" | "SUSPENDED" | "INACTIVE";
export type ScheduleProgress = "UPCOMING" | "IN_PROGRESS" | "ENDED";

export type ScheduleItem = {
  scheduleUuid: string;
  operationStartDate: string;
  operationEndDate: string;
  startTime: string;
  endTime: string;
  maxCapacity: number;
  status: ScheduleStatus;
  progress: ScheduleProgress | null;
};

export type ScheduleListResult =
  | { kind: "ok"; schedules: ScheduleItem[]; totalElements: number }
  | { kind: "unauthorized" | "forbidden" | "unavailable" };

export type CreateScheduleFailure =
  | "invalid"
  | "invalid-period"
  | "in-past"
  | "out-of-program-period"
  | "nights-mismatch"
  | "duplicated"
  | "capacity-not-set"
  | "capacity-exceeded"
  | "too-many"
  | "has-bookings"
  | "booking-history"
  | "delete-period-passed"
  | "not-found"
  | "unauthorized"
  | "forbidden"
  | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object");

const text = (value: unknown) => (typeof value === "string" ? value : null);

function toImage(item: unknown): ProgramImage | null {
  if (!isRecord(item)) return null;
  const { mediaUuid, mediaUrl, thumbnailed } = item;
  if (typeof mediaUuid !== "string" || typeof mediaUrl !== "string") return null;
  return { mediaUuid, mediaUrl, thumbnailed: thumbnailed === true };
}

function toTimetableItem(item: unknown): ProgramTimetableItem | null {
  if (!isRecord(item)) return null;
  const { dayNo, startTime, endTime, title } = item;
  if (
    !Number.isInteger(dayNo) ||
    typeof startTime !== "string" ||
    typeof endTime !== "string" ||
    typeof title !== "string"
  ) {
    return null;
  }
  return { dayNo: dayNo as number, startTime, endTime, title, description: text(item.description) };
}

function toManagedProgram(data: unknown): ManagedProgram | null {
  if (!isRecord(data)) return null;
  const { programUuid, name, category, status, nights } = data;
  if (
    typeof programUuid !== "string" ||
    typeof name !== "string" ||
    typeof category !== "string" ||
    (status !== "ACTIVE" && status !== "SUSPENDED") ||
    (nights !== null && !Number.isInteger(nights))
  ) {
    return null;
  }
  // 백엔드가 노출 순서대로 줍니다
  const images = Array.isArray(data.images) ? data.images.map(toImage) : [];
  if (images.some((image) => image === null)) return null;
  const timetables = Array.isArray(data.timetables) ? data.timetables.map(toTimetableItem) : [];
  if (timetables.some((row) => row === null)) return null;
  return {
    programUuid,
    name,
    category,
    status,
    // 백엔드는 박수를 비워 두면 0(당일)으로 저장합니다
    nights: (nights as number | null) ?? 0,
    startDate: text(data.startDate),
    endDate: text(data.endDate),
    images: images as ProgramImage[],
    timetables: timetables as ProgramTimetableItem[],
    adminSuspended: data.adminSuspended === true,
  };
}

const scheduleStatuses = new Set<string>(["ACTIVE", "SUSPENDED", "INACTIVE"]);
const scheduleProgresses = new Set<string>(["UPCOMING", "IN_PROGRESS", "ENDED"]);

function toSchedule(item: unknown): ScheduleItem | null {
  if (!isRecord(item)) return null;
  const { scheduleUuid, operationStartDate, operationEndDate, startTime, endTime, maxCapacity } =
    item;
  if (
    typeof scheduleUuid !== "string" ||
    typeof operationStartDate !== "string" ||
    typeof operationEndDate !== "string" ||
    typeof startTime !== "string" ||
    typeof endTime !== "string" ||
    !Number.isInteger(maxCapacity) ||
    typeof item.status !== "string" ||
    !scheduleStatuses.has(item.status)
  ) {
    return null;
  }
  return {
    scheduleUuid,
    operationStartDate,
    operationEndDate,
    startTime,
    endTime,
    maxCapacity: maxCapacity as number,
    status: item.status as ScheduleStatus,
    progress:
      typeof item.progress === "string" && scheduleProgresses.has(item.progress)
        ? (item.progress as ScheduleProgress)
        : null,
  };
}

function programPath(programUuid: string) {
  return `/api/v1/temples/me/programs/${encodeURIComponent(programUuid)}`;
}

/** 내 프로그램 상세: GET /api/v1/temples/me/programs/{programUuid} */
export async function getMyProgram(
  session: OperatorSession,
  programUuid: string,
): Promise<ManagedProgramResult> {
  try {
    const response = await serverApiRequest<unknown>(
      programPath(programUuid),
      requestInit(session),
    );
    const program =
      isRecord(response) && response.success === true ? toManagedProgram(response.data) : null;
    return program ? { kind: "ok", program } : { kind: "unavailable" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    if (error.status === 404) return { kind: "not-found" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    return { kind: "unavailable" };
  }
}

/** 내 프로그램 회차 목록: 입실일이 from 이후인 회차 (최대 100건) */
export async function getMySchedules(
  session: OperatorSession,
  programUuid: string,
  from: string,
): Promise<ScheduleListResult> {
  const query = new URLSearchParams({ from, page: "0", size: "100" });
  try {
    const response = await serverApiRequest<unknown>(
      `${programPath(programUuid)}/schedules?${query}`,
      requestInit(session),
    );
    if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
      return { kind: "unavailable" };
    }
    const rows = response.data.content;
    if (!Array.isArray(rows)) return { kind: "unavailable" };
    // 백엔드가 입실일 · 시작 시각 순으로 정렬해서 줍니다
    const schedules = rows.map(toSchedule);
    if (schedules.some((schedule) => schedule === null)) return { kind: "unavailable" };
    const total = response.data.totalElements;
    return {
      kind: "ok",
      schedules: schedules as ScheduleItem[],
      totalElements: typeof total === "number" ? total : schedules.length,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return { kind: "unauthorized" };
    if (error instanceof ApiError && error.status === 403) return { kind: "forbidden" };
    return { kind: "unavailable" };
  }
}

const createFailureByCode: Record<string, CreateScheduleFailure> = {
  INVALID_SCHEDULE_PERIOD: "invalid-period",
  SCHEDULE_IN_PAST: "in-past",
  SCHEDULE_OUT_OF_PROGRAM_PERIOD: "out-of-program-period",
  SCHEDULE_NIGHTS_MISMATCH: "nights-mismatch",
  SCHEDULE_SLOT_DUPLICATED: "duplicated",
  TEMPLE_CAPACITY_NOT_SET: "capacity-not-set",
  CONCURRENT_CAPACITY_EXCEEDED: "capacity-exceeded",
  TOO_MANY_RECURRING_SCHEDULES: "too-many",
  SCHEDULE_HAS_BOOKINGS: "has-bookings",
  SCHEDULE_HAS_BOOKING_HISTORY: "booking-history",
  SCHEDULE_DELETE_PERIOD_PASSED: "delete-period-passed",
};

function toCreateFailure(error: unknown): CreateScheduleFailure {
  if (!(error instanceof ApiError)) return "unavailable";
  const known = error.code ? createFailureByCode[error.code] : undefined;
  if (known) return known;
  if (error.status === 400) return "invalid";
  if (error.status === 401) return "unauthorized";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "not-found";
  console.error("[schedule] 회차 API 실패", {
    status: error.status,
    code: error.code ?? "UNKNOWN",
  });
  return "unavailable";
}

/** 회차 1개 등록: POST /api/v1/programs/{programUuid}/schedules → 201 */
export async function createSchedule(
  session: OperatorSession,
  programUuid: string,
  values: ScheduleFormValues,
  nights: number,
): Promise<{ kind: "ok" } | { kind: CreateScheduleFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/programs/${encodeURIComponent(programUuid)}/schedules`,
      requestInit(session, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toCreateScheduleBody(values, nights)),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toCreateFailure(error) };
  }
}

/** 반복 등록: POST /api/v1/programs/{programUuid}/schedules/recurring → 201
 * 같은 시작 시각 회차가 이미 있거나 지난 날은 백엔드가 건너뛰고 skippedDates로 알려 줍니다 */
export async function createRecurringSchedules(
  session: OperatorSession,
  programUuid: string,
  values: ScheduleFormValues,
  repeat: RepeatValues,
  nights: number,
): Promise<
  | { kind: "ok"; createdCount: number | null; skippedCount: number | null }
  | { kind: CreateScheduleFailure }
> {
  try {
    const response = await serverApiRequest<unknown>(
      `/api/v1/programs/${encodeURIComponent(programUuid)}/schedules/recurring`,
      requestInit(session, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toRecurringScheduleBody(values, repeat, nights)),
      }),
    );
    const data = isRecord(response) && isRecord(response.data) ? response.data : null;
    if (!data || !Array.isArray(data.created) || !Array.isArray(data.skippedDates)) {
      // 201은 받았지만 개수를 알 수 없을 때. 화면이 목록을 다시 읽어 보여 줍니다
      return { kind: "ok", createdCount: null, skippedCount: null };
    }
    return {
      kind: "ok",
      createdCount: data.created.length,
      skippedCount: data.skippedDates.length,
    };
  } catch (error) {
    return { kind: toCreateFailure(error) };
  }
}

function schedulePath(programUuid: string, scheduleUuid: string) {
  return `/api/v1/programs/${encodeURIComponent(programUuid)}/schedules/${encodeURIComponent(scheduleUuid)}`;
}

/** 회차 수정: PATCH /api/v1/programs/{programUuid}/schedules/{scheduleUuid}
 * 예약이 있으면 날짜 변경 · 정원 축소는 백엔드가 막습니다 (정원 늘리기 · 시간 변경은 가능) */
export async function updateSchedule(
  session: OperatorSession,
  programUuid: string,
  scheduleUuid: string,
  values: ScheduleFormValues,
  nights: number,
): Promise<{ kind: "ok" } | { kind: CreateScheduleFailure }> {
  try {
    await serverApiRequest<unknown>(
      schedulePath(programUuid, scheduleUuid),
      requestInit(session, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toCreateScheduleBody(values, nights)),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toCreateFailure(error) };
  }
}

/** 회차 판매 중 · 판매 중지: PATCH .../schedules/{scheduleUuid}/status (예약이 있어도 가능) */
export async function changeScheduleStatus(
  session: OperatorSession,
  programUuid: string,
  scheduleUuid: string,
  status: "ACTIVE" | "SUSPENDED",
): Promise<{ kind: "ok" } | { kind: CreateScheduleFailure }> {
  try {
    await serverApiRequest<unknown>(
      `${schedulePath(programUuid, scheduleUuid)}/status`,
      requestInit(session, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toCreateFailure(error) };
  }
}

/** 회차 삭제: DELETE .../schedules/{scheduleUuid} → 204
 * 예약 이력이 없고, 판매 시작 전이거나 오픈 후 7일 이내일 때만 지워집니다 */
export async function deleteSchedule(
  session: OperatorSession,
  programUuid: string,
  scheduleUuid: string,
): Promise<{ kind: "ok" } | { kind: CreateScheduleFailure }> {
  try {
    await serverApiRequest<unknown>(
      schedulePath(programUuid, scheduleUuid),
      requestInit(session, { method: "DELETE" }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toCreateFailure(error) };
  }
}
