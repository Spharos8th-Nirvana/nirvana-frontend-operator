import { bookingStatuses, type BookingStatus } from "@/features/operator/booking/booking-search";

const statusStyles: Record<BookingStatus, string> = {
  PENDING_PAYMENT: "bg-amber-50 text-amber-900",
  CONFIRMED: "bg-emerald-50 text-emerald-900",
  COMPLETED: "bg-zinc-100 text-zinc-800",
  CANCELED: "bg-red-50 text-red-800",
  NOSHOW: "bg-zinc-100 text-zinc-800",
};

/** 예약 상태 표시 (목록 · 상세에서 함께 씁니다) */
export function OperatorBookingStatusBadge({ status }: { status: BookingStatus }) {
  const label = bookingStatuses.find((option) => option.value === status)?.label ?? status;
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status]}`}
    >
      {label}
    </span>
  );
}
