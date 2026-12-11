import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import {
  bookingStatuses,
  toSearchQuery,
  type BookingSearch,
  type BookingStatus,
} from "@/features/operator/booking/booking-search";

type OperatorSession = { accessToken: string };

/** 예약 목록 한 줄. contactName 은 백엔드가 가린 값입니다 */
export type BookingSummary = {
  bookingUuid: string;
  bookingNumber: string;
  contactName: string;
  programTitle: string;
  startDate: string | null;
  status: BookingStatus;
  cancelByType: string | null;
  cancelReason: string | null;
};

export type BookingListResult =
  | {
      kind: "ok";
      bookings: BookingSummary[];
      page: number;
      totalElements: number;
      totalPages: number;
    }
  | { kind: "invalid" | "unauthorized" | "forbidden" | "unavailable" };

function requestInit(session: OperatorSession): RequestInit {
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object");

const text = (value: unknown) => (typeof value === "string" ? value : null);

function toBooking(item: unknown): BookingSummary | null {
  if (!isRecord(item)) return null;
  const { bookingUuid, bookingNumber, programTitle, status } = item;
  if (
    typeof bookingUuid !== "string" ||
    typeof bookingNumber !== "string" ||
    typeof programTitle !== "string" ||
    !bookingStatuses.some((option) => option.value === status)
  ) {
    return null;
  }
  return {
    bookingUuid,
    bookingNumber,
    programTitle,
    contactName: text(item.contactName) ?? "",
    startDate: text(item.startDate),
    status: status as BookingStatus,
    cancelByType: text(item.cancelByType),
    cancelReason: text(item.cancelReason),
  };
}

/** 사찰 예약 목록 · 취소 내역: GET /api/v1/bookings?templeUuid=… (최신 신청순, 20건씩) */
export async function getTempleBookings(
  session: OperatorSession,
  templeUuid: string,
  search: BookingSearch,
): Promise<BookingListResult> {
  const query = toSearchQuery(search);
  query.set("templeUuid", templeUuid);
  query.set("page", String(search.page));
  query.set("size", "20");

  try {
    const response = await serverApiRequest<unknown>(
      `/api/v1/bookings?${query}`,
      requestInit(session),
    );
    if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
      return { kind: "unavailable" };
    }
    const data = response.data;
    if (!Array.isArray(data.content)) return { kind: "unavailable" };
    const bookings = data.content.map(toBooking);
    if (bookings.some((booking) => booking === null)) return { kind: "unavailable" };
    return {
      kind: "ok",
      bookings: bookings as BookingSummary[],
      page: typeof data.page === "number" ? data.page : search.page,
      totalElements: typeof data.totalElements === "number" ? data.totalElements : 0,
      totalPages: typeof data.totalPages === "number" ? data.totalPages : 1,
    };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error("[booking] 운영자 예약 목록 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    return { kind: "unavailable" };
  }
}
