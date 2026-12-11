import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";

type OperatorSession = { accessToken: string };

export type BookingActionFailure =
  | "invalid"
  | "not-found"
  | "unauthorized"
  | "forbidden"
  | "not-cancelable"
  | "not-confirmed"
  | "not-started"
  | "not-ended"
  | "unavailable";

export type BookingActionResult = { kind: "ok" } | { kind: BookingActionFailure };

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const failureByCode: Record<string, BookingActionFailure> = {
  BOOKING_NOT_CANCELABLE: "not-cancelable",
  BOOKING_NOT_CONFIRMED: "not-confirmed",
  SCHEDULE_NOT_STARTED: "not-started",
  SCHEDULE_NOT_ENDED: "not-ended",
};

async function postAction(
  session: OperatorSession,
  path: string,
  label: string,
  body?: unknown,
): Promise<BookingActionResult> {
  try {
    await serverApiRequest<unknown>(
      path,
      requestInit(session, {
        method: "POST",
        ...(body === undefined
          ? {}
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error(`[booking] ${label} API 실패`, {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    const known = error.code ? failureByCode[error.code] : undefined;
    if (known) return { kind: known };
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    return { kind: "unavailable" };
  }
}

const bookingPath = (bookingUuid: string, action: string) =>
  `/api/v1/bookings/${encodeURIComponent(bookingUuid)}/${action}`;

/** 사찰 측 예약 취소: POST …/operator-cancel (결제 대기 · 예약 확정만, 확정은 전액 환불) */
export function cancelBookingByOperator(
  session: OperatorSession,
  bookingUuid: string,
  cancelReason: string,
) {
  return postAction(session, bookingPath(bookingUuid, "operator-cancel"), "사찰 측 예약 취소", {
    cancelReason,
  });
}

/** 이용 완료: POST …/complete (예약 확정 + 회차 종료일 당일부터) */
export function completeBooking(session: OperatorSession, bookingUuid: string) {
  return postAction(session, bookingPath(bookingUuid, "complete"), "이용 완료 처리");
}

/** 노쇼: POST …/no-show (예약 확정 + 회차 시작일 당일부터, 환불 · 좌석 반환 없음) */
export function markBookingNoShow(session: OperatorSession, bookingUuid: string) {
  return postAction(session, bookingPath(bookingUuid, "no-show"), "노쇼 처리");
}
