import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";

type OperatorSession = { accessToken: string };

/** 명단 한 줄. 현장 운영용이라 이름 · 연락처를 가리지 않은 값입니다 (화면에만 보여 주고 로그에 남기지 않습니다) */
export type RosterParticipant = {
  bookingNumber: string;
  representative: boolean;
  name: string;
  age: number | null;
  type: string | null;
  gender: string | null;
  phone: string | null;
  countryCode: string | null;
};

export type RosterSummary = {
  startDate: string | null;
  endDate: string | null;
  programName: string | null;
  confirmedBookingCount: number;
  participantCount: number;
  adultCount: number;
  youthCount: number;
  maleCount: number;
  femaleCount: number;
  genderUnknownCount: number;
};

export type ScheduleRoster = { summary: RosterSummary; participants: RosterParticipant[] };

export type ScheduleRosterResult =
  | { kind: "ok"; roster: ScheduleRoster }
  | { kind: "not-found" | "unauthorized" | "forbidden" | "unavailable" };

function requestInit(session: OperatorSession): RequestInit {
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object");
const text = (value: unknown) => (typeof value === "string" ? value : null);
const count = (value: unknown) => (typeof value === "number" && value >= 0 ? value : 0);

function toSummary(value: unknown): RosterSummary {
  const summary = isRecord(value) ? value : {};
  return {
    startDate: text(summary.startDate),
    endDate: text(summary.endDate),
    programName: text(summary.programName),
    confirmedBookingCount: count(summary.confirmedBookingCount),
    participantCount: count(summary.participantCount),
    adultCount: count(summary.adultCount),
    youthCount: count(summary.youthCount),
    maleCount: count(summary.maleCount),
    femaleCount: count(summary.femaleCount),
    genderUnknownCount: count(summary.genderUnknownCount),
  };
}

function toParticipant(item: unknown): RosterParticipant | null {
  if (!isRecord(item)) return null;
  return {
    bookingNumber: text(item.bookingNumber) ?? "",
    representative: item.representative === true,
    name: text(item.name) ?? "",
    age: typeof item.age === "number" ? item.age : null,
    type: text(item.type),
    gender: text(item.gender),
    phone: text(item.phone),
    countryCode: text(item.countryCode),
  };
}

/** 회차별 확정 참가자 명단: GET /api/v1/bookings/schedules/{scheduleUuid}/participants */
export async function getScheduleRoster(
  session: OperatorSession,
  scheduleUuid: string,
): Promise<ScheduleRosterResult> {
  try {
    const response = await serverApiRequest<unknown>(
      `/api/v1/bookings/schedules/${encodeURIComponent(scheduleUuid)}/participants`,
      requestInit(session),
    );
    if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
      return { kind: "unavailable" };
    }
    const { summary, participants } = response.data;
    if (!Array.isArray(participants)) return { kind: "unavailable" };
    return {
      kind: "ok",
      roster: {
        summary: toSummary(summary),
        participants: participants.map(toParticipant).filter((item) => item !== null),
      },
    };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error("[booking] 회차 참가자 명단 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    if (error.status === 400 || error.status === 404) return { kind: "not-found" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    return { kind: "unavailable" };
  }
}
