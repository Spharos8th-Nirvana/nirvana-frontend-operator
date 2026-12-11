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

/** 예약 상세의 참가자. name 은 백엔드가 가린 값입니다 */
export type BookingParticipant = {
  representative: boolean;
  name: string;
  age: number | null;
  type: string | null;
  gender: string | null;
};

/** 상태 이력 한 줄. createdAt 은 UTC 시각 "YYYY-MM-DDTHH:mm:ssZ" 입니다 */
export type BookingStatusHistory = {
  status: string;
  createdAt: string | null;
  updateByType: string | null;
  changeReason: string | null;
};

/** 결제 정보. 결제 조회 권한(paymentRead)이 없으면 상세에서 null 로 옵니다 */
export type BookingPayment = {
  method: string | null;
  amount: number | null;
  status: string | null;
  depositDueAt: string | null;
};

export type BookingContact = { name: string; phone: string; email: string };

export type BookingDetail = {
  bookingUuid: string;
  bookingNumber: string;
  programTitle: string;
  startDate: string | null;
  endDate: string | null;
  adultCount: number;
  youthCount: number;
  totalPrice: number | null;
  status: BookingStatus;
  /** 가린 이름 · 전화 · 이메일 */
  contact: BookingContact;
  requestNote: string | null;
  participants: BookingParticipant[];
  statusHistories: BookingStatusHistory[];
  payment: BookingPayment | null;
};

export type BookingDetailResult =
  | { kind: "ok"; booking: BookingDetail }
  | { kind: "not-found" | "unauthorized" | "forbidden" | "unavailable" };

export type BookingContactResult =
  | { kind: "ok"; contact: BookingContact }
  | { kind: "not-found" | "unauthorized" | "forbidden" | "unavailable" };

const count = (value: unknown) => (typeof value === "number" && value >= 0 ? value : 0);
const numberOrNull = (value: unknown) => (typeof value === "number" ? value : null);

function toContact(value: unknown): BookingContact {
  const contact = isRecord(value) ? value : {};
  return {
    name: text(contact.name) ?? "",
    phone: text(contact.phone) ?? "",
    email: text(contact.email) ?? "",
  };
}

function toParticipant(item: unknown): BookingParticipant | null {
  if (!isRecord(item)) return null;
  return {
    representative: item.representative === true,
    name: text(item.name) ?? "",
    age: numberOrNull(item.age),
    type: text(item.type),
    gender: text(item.gender),
  };
}

function toHistory(item: unknown): BookingStatusHistory | null {
  if (!isRecord(item) || typeof item.status !== "string") return null;
  return {
    status: item.status,
    createdAt: text(item.createdAt),
    updateByType: text(item.updateByType),
    changeReason: text(item.changeReason),
  };
}

function toPayment(value: unknown): BookingPayment | null {
  if (!isRecord(value)) return null;
  return {
    method: text(value.method),
    amount: numberOrNull(value.amount),
    status: text(value.status),
    depositDueAt: text(value.depositDueAt),
  };
}

function toDetail(data: unknown): BookingDetail | null {
  if (!isRecord(data)) return null;
  const { bookingUuid, bookingNumber, programTitle, status } = data;
  if (
    typeof bookingUuid !== "string" ||
    typeof bookingNumber !== "string" ||
    typeof programTitle !== "string" ||
    !bookingStatuses.some((option) => option.value === status)
  ) {
    return null;
  }
  const participants = Array.isArray(data.participants)
    ? data.participants.map(toParticipant).filter((item) => item !== null)
    : [];
  const statusHistories = Array.isArray(data.statusHistories)
    ? data.statusHistories.map(toHistory).filter((item) => item !== null)
    : [];
  return {
    bookingUuid,
    bookingNumber,
    programTitle,
    startDate: text(data.startDate),
    endDate: text(data.endDate),
    adultCount: count(data.adultCount),
    youthCount: count(data.youthCount),
    totalPrice: numberOrNull(data.totalPrice),
    status: status as BookingStatus,
    contact: toContact(data.contact),
    requestNote: text(data.requestNote),
    participants,
    statusHistories,
    payment: toPayment(data.payment),
  };
}

type DetailFailure = { kind: "not-found" | "unauthorized" | "forbidden" | "unavailable" };

function toFailure(error: unknown, label: string): DetailFailure {
  if (!(error instanceof ApiError)) return { kind: "unavailable" };
  console.error(`[booking] ${label} API 실패`, {
    status: error.status,
    code: error.code ?? "UNKNOWN",
  });
  if (error.status === 400 || error.status === 404) return { kind: "not-found" };
  if (error.status === 401) return { kind: "unauthorized" };
  if (error.status === 403) return { kind: "forbidden" };
  return { kind: "unavailable" };
}

/** 예약 상세 (이름 · 연락처 가림): GET /api/v1/bookings/{bookingUuid}/operator-detail */
export async function getBookingDetail(
  session: OperatorSession,
  bookingUuid: string,
): Promise<BookingDetailResult> {
  try {
    const response = await serverApiRequest<unknown>(
      `/api/v1/bookings/${encodeURIComponent(bookingUuid)}/operator-detail`,
      requestInit(session),
    );
    if (!isRecord(response) || response.success !== true) return { kind: "unavailable" };
    const booking = toDetail(response.data);
    return booking ? { kind: "ok", booking } : { kind: "unavailable" };
  } catch (error) {
    return toFailure(error, "운영자 예약 상세");
  }
}

/** 예약자 연락처 전체: GET /api/v1/bookings/{bookingUuid}/contact ('보기'를 눌렀을 때만 부릅니다) */
export async function getBookingContact(
  session: OperatorSession,
  bookingUuid: string,
): Promise<BookingContactResult> {
  try {
    const response = await serverApiRequest<unknown>(
      `/api/v1/bookings/${encodeURIComponent(bookingUuid)}/contact`,
      requestInit(session),
    );
    if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
      return { kind: "unavailable" };
    }
    return { kind: "ok", contact: toContact(response.data) };
  } catch (error) {
    return toFailure(error, "예약자 연락처");
  }
}
