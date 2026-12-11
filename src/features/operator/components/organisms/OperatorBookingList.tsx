import Link from "next/link";

import type { BookingSummary } from "@/features/operator/api/operator-booking-api";
import {
  bookingStatuses,
  cancelByLabels,
  toSearchQuery,
  type BookingSearch,
  type BookingStatus,
} from "@/features/operator/booking/booking-search";

const statusStyles: Record<BookingStatus, string> = {
  PENDING_PAYMENT: "bg-amber-50 text-amber-900",
  CONFIRMED: "bg-emerald-50 text-emerald-900",
  COMPLETED: "bg-zinc-100 text-zinc-800",
  CANCELED: "bg-red-50 text-red-800",
  NOSHOW: "bg-zinc-100 text-zinc-800",
};

const statusLabel = (status: BookingStatus) =>
  bookingStatuses.find((option) => option.value === status)?.label ?? status;

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-emerald-800";

type Props = {
  bookings: BookingSummary[];
  search: BookingSearch;
  page: number;
  totalPages: number;
  totalElements: number;
};

export function OperatorBookingList({ bookings, search, page, totalPages, totalElements }: Props) {
  const filtered = toSearchQuery(search).size > 0;

  function pageUrl(nextPage: number) {
    const query = toSearchQuery(search);
    query.set("page", String(nextPage));
    return `/bookings?${query}`;
  }

  return (
    <>
      <form
        action="/bookings"
        className="mt-5 grid min-w-0 gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-3"
      >
        <div className="min-w-0 space-y-1">
          <label htmlFor="booking-programTitle" className="block text-sm font-medium text-zinc-700">
            프로그램 이름
          </label>
          <input
            id="booking-programTitle"
            name="programTitle"
            defaultValue={search.programTitle}
            maxLength={150}
            className={inputClassName}
          />
        </div>
        <div className="min-w-0 space-y-1">
          <label
            htmlFor="booking-bookingNumber"
            className="block text-sm font-medium text-zinc-700"
          >
            예약번호
          </label>
          <input
            id="booking-bookingNumber"
            name="bookingNumber"
            defaultValue={search.bookingNumber}
            maxLength={30}
            className={inputClassName}
          />
        </div>
        <div className="min-w-0 space-y-1">
          <label htmlFor="booking-contactName" className="block text-sm font-medium text-zinc-700">
            예약자 이름
          </label>
          <input
            id="booking-contactName"
            name="contactName"
            defaultValue={search.contactName}
            maxLength={50}
            className={inputClassName}
          />
        </div>
        <div className="min-w-0 space-y-1">
          <label
            htmlFor="booking-startDateFrom"
            className="block text-sm font-medium text-zinc-700"
          >
            체험 시작일 (부터)
          </label>
          <input
            id="booking-startDateFrom"
            name="startDateFrom"
            type="date"
            defaultValue={search.startDateFrom}
            className={inputClassName}
          />
        </div>
        <div className="min-w-0 space-y-1">
          <label htmlFor="booking-startDateTo" className="block text-sm font-medium text-zinc-700">
            체험 시작일 (까지)
          </label>
          <input
            id="booking-startDateTo"
            name="startDateTo"
            type="date"
            defaultValue={search.startDateTo}
            className={inputClassName}
          />
        </div>
        <div className="min-w-0 space-y-1">
          <label htmlFor="booking-status" className="block text-sm font-medium text-zinc-700">
            상태
          </label>
          <select
            id="booking-status"
            name="status"
            defaultValue={search.status}
            className={inputClassName}
          >
            <option value="">모든 상태</option>
            {bookingStatuses.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <button
            type="submit"
            className="rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
            검색
          </button>
          {filtered && (
            <Link
              href="/bookings"
              className="rounded-md border border-zinc-400 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              조건 지우기
            </Link>
          )}
        </div>
      </form>

      <p className="mt-4 text-sm text-zinc-600" role="status">
        {filtered ? "검색 결과" : "전체 예약"} {totalElements.toLocaleString("ko-KR")}건
      </p>

      {bookings.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm break-keep text-zinc-600">
          {filtered ? "조건에 맞는 예약이 없어요." : "아직 들어온 예약이 없어요."}
        </p>
      ) : (
        <ul className="mt-3 grid min-w-0 gap-3">
          {bookings.map((booking) => (
            <li
              key={booking.bookingUuid}
              className="min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
            >
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-zinc-600 tabular-nums">
                    예약번호 {booking.bookingNumber}
                  </p>
                  <h2 className="mt-1 font-semibold break-words text-zinc-900">
                    {booking.programTitle}
                  </h2>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[booking.status]}`}
                >
                  {statusLabel(booking.status)}
                </span>
              </div>

              <dl className="mt-3 grid min-w-0 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                <div className="flex min-w-0 gap-2">
                  <dt className="shrink-0 text-zinc-600">체험 시작일</dt>
                  <dd className="text-zinc-900 tabular-nums">{booking.startDate ?? "—"}</dd>
                </div>
                <div className="flex min-w-0 gap-2">
                  <dt className="shrink-0 text-zinc-600">예약자</dt>
                  <dd className="min-w-0 break-words text-zinc-900">
                    {booking.contactName || "—"}
                  </dd>
                </div>
              </dl>

              {booking.status === "CANCELED" && (
                <p className="mt-2 rounded-md bg-zinc-50 px-3 py-2 text-sm break-keep text-zinc-700">
                  취소: {cancelByLabels[booking.cancelByType ?? ""] ?? "알 수 없음"}
                  {booking.cancelReason ? ` · ${booking.cancelReason}` : ""}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="예약 목록 페이지"
          className="mt-5 flex flex-wrap items-center justify-between gap-3"
        >
          <Link
            aria-disabled={page <= 0}
            tabIndex={page <= 0 ? -1 : undefined}
            className={`rounded-md border px-3 py-2 text-sm ${
              page <= 0
                ? "pointer-events-none border-zinc-200 text-zinc-400"
                : "border-zinc-400 text-zinc-800"
            }`}
            href={pageUrl(Math.max(0, page - 1))}
          >
            이전
          </Link>

          <span className="text-sm text-zinc-600">
            {page + 1} / {totalPages}
          </span>

          <Link
            aria-disabled={page + 1 >= totalPages}
            tabIndex={page + 1 >= totalPages ? -1 : undefined}
            className={`rounded-md border px-3 py-2 text-sm ${
              page + 1 >= totalPages
                ? "pointer-events-none border-zinc-200 text-zinc-400"
                : "border-zinc-400 text-zinc-800"
            }`}
            href={pageUrl(Math.min(totalPages - 1, page + 1))}
          >
            다음
          </Link>
        </nav>
      )}
    </>
  );
}
