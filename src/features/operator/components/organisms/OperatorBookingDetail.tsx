import type { BookingDetail } from "@/features/operator/api/operator-booking-api";
import { bookingStatuses, cancelByLabels } from "@/features/operator/booking/booking-search";
import { OperatorBookingStatusBadge } from "@/features/operator/components/atoms/OperatorBookingStatusBadge";
import { OperatorBookingContact } from "@/features/operator/components/organisms/OperatorBookingContact";

const participantTypeLabels: Record<string, string> = { ADULT: "성인", YOUTH: "청소년" };
const genderLabels: Record<string, string> = { MALE: "남", FEMALE: "여" };
const paymentMethodLabels: Record<string, string> = { CARD: "카드", VIRTUAL_ACCOUNT: "가상계좌" };
const paymentStatusLabels: Record<string, string> = {
  READY: "결제 준비",
  APPROVING: "승인 중",
  WAITING_DEPOSIT: "입금 대기",
  SUCCEEDED: "결제 완료",
  FAILED: "결제 실패",
  CANCELED: "결제 취소",
  EXPIRED: "기한 만료",
};

const statusLabel = (status: string) =>
  bookingStatuses.find((option) => option.value === status)?.label ?? status;

const won = (amount: number | null) =>
  amount === null ? "—" : `${amount.toLocaleString("ko-KR")}원`;

// 백엔드는 UTC 시각 "YYYY-MM-DDTHH:mm:ssZ"를 줍니다 → 한국 시각 "YYYY-MM-DD HH:mm"
const seoulDateTime = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function dateTime(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    seoulDateTime.formatToParts(date).find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}`;
}

export function OperatorBookingDetail({ booking }: { booking: BookingDetail }) {
  const period =
    booking.startDate && booking.endDate && booking.endDate !== booking.startDate
      ? `${booking.startDate} ~ ${booking.endDate}`
      : (booking.startDate ?? "—");

  return (
    <>
      <section
        aria-labelledby="booking-summary-title"
        className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-zinc-600 tabular-nums">예약번호 {booking.bookingNumber}</p>
            <h2 id="booking-summary-title" className="mt-1 font-semibold break-words">
              {booking.programTitle}
            </h2>
          </div>
          <OperatorBookingStatusBadge status={booking.status} />
        </div>

        <dl className="mt-3 grid min-w-0 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div className="flex min-w-0 gap-2">
            <dt className="shrink-0 text-zinc-600">체험 기간</dt>
            <dd className="text-zinc-900 tabular-nums">{period}</dd>
          </div>
          <div className="flex min-w-0 gap-2">
            <dt className="shrink-0 text-zinc-600">인원</dt>
            <dd className="text-zinc-900">
              성인 {booking.adultCount}명 · 청소년 {booking.youthCount}명
            </dd>
          </div>
          <div className="flex min-w-0 gap-2">
            <dt className="shrink-0 text-zinc-600">예약 금액</dt>
            <dd className="text-zinc-900 tabular-nums">{won(booking.totalPrice)}</dd>
          </div>
        </dl>
      </section>

      <OperatorBookingContact bookingUuid={booking.bookingUuid} maskedContact={booking.contact} />

      <section
        aria-labelledby="booking-note-title"
        className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <h2 id="booking-note-title" className="font-semibold">
          요청 사항
        </h2>
        <p className="mt-2 text-sm break-words whitespace-pre-line text-zinc-800">
          {booking.requestNote?.trim() || "요청 사항이 없어요."}
        </p>
      </section>

      <section
        aria-labelledby="booking-participants-title"
        className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <h2 id="booking-participants-title" className="font-semibold">
          참가자 {booking.participants.length}명
        </h2>
        {booking.participants.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600">참가자 정보가 없어요.</p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-100">
            {booking.participants.map((participant, index) => (
              <li
                key={index}
                className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
              >
                <span className="min-w-0 font-medium break-words text-zinc-900">
                  {participant.name || "—"}
                </span>
                {participant.representative && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                    대표
                  </span>
                )}
                <span className="text-zinc-700">
                  {[
                    participantTypeLabels[participant.type ?? ""],
                    participant.age === null ? null : `${participant.age}세`,
                    genderLabels[participant.gender ?? ""],
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="booking-payment-title"
        className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <h2 id="booking-payment-title" className="font-semibold">
          결제
        </h2>
        {booking.payment ? (
          <dl className="mt-2 grid min-w-0 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div className="flex min-w-0 gap-2">
              <dt className="shrink-0 text-zinc-600">결제 수단</dt>
              <dd className="text-zinc-900">
                {paymentMethodLabels[booking.payment.method ?? ""] ?? "—"}
              </dd>
            </div>
            <div className="flex min-w-0 gap-2">
              <dt className="shrink-0 text-zinc-600">결제 상태</dt>
              <dd className="text-zinc-900">
                {paymentStatusLabels[booking.payment.status ?? ""] ?? "확인 중"}
              </dd>
            </div>
            <div className="flex min-w-0 gap-2">
              <dt className="shrink-0 text-zinc-600">결제 금액</dt>
              <dd className="text-zinc-900 tabular-nums">{won(booking.payment.amount)}</dd>
            </div>
            {booking.payment.depositDueAt && (
              <div className="flex min-w-0 gap-2">
                <dt className="shrink-0 text-zinc-600">입금 기한</dt>
                <dd className="text-zinc-900 tabular-nums">
                  {dateTime(booking.payment.depositDueAt)}
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="mt-2 text-sm break-keep text-zinc-600">
            결제 정보가 없거나, 결제 정보를 볼 권한이 없어요.
          </p>
        )}
      </section>

      <section
        aria-labelledby="booking-history-title"
        className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <h2 id="booking-history-title" className="font-semibold">
          상태 이력
        </h2>
        {booking.statusHistories.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600">상태 이력이 없어요.</p>
        ) : (
          <ol className="mt-2 space-y-2">
            {booking.statusHistories.map((history, index) => (
              <li key={index} className="min-w-0 text-sm">
                <span className="text-zinc-600 tabular-nums">{dateTime(history.createdAt)}</span>
                <span className="ml-2 font-medium text-zinc-900">
                  {statusLabel(history.status)}
                </span>
                <span className="ml-2 text-zinc-600">
                  ({cancelByLabels[history.updateByType ?? ""] ?? "알 수 없음"})
                </span>
                {history.changeReason && (
                  <p className="mt-0.5 break-words text-zinc-700">{history.changeReason}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
