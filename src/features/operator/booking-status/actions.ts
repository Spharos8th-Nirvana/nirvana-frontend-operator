"use server";

/**
 * 예약 처리 (사찰 측 취소 · 이용 완료 · 노쇼)
 * - 처리할 수 있는지(상태 · 날짜 · 권한)는 백엔드가 최종 확인합니다
 * - 성공하면 상세 화면으로 돌아가 바뀐 상태를 다시 불러옵니다
 */
import { revalidatePath } from "next/cache";
import { RedirectType, redirect } from "next/navigation";

import {
  cancelBookingByOperator,
  completeBooking,
  markBookingNoShow,
  type BookingActionFailure,
} from "@/features/operator/api/operator-booking-action-api";
import { getOperatorSession } from "@/features/operator/auth/session";

export type BookingActionState = { ok: false; message: string };

export type BookingStatusAction = "cancel" | "complete" | "no-show";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CANCEL_REASON_MAX = 255;

const failureMessages: Record<BookingActionFailure, string> = {
  invalid: "입력값을 확인해 주세요. 취소 사유는 1~255자로 적어 주세요.",
  "not-found": "예약을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 예약을 처리할 권한이 없어요. 사찰 대표 운영자에게 문의해 주세요.",
  "not-cancelable":
    "결제 대기나 예약 확정 상태만 취소할 수 있어요. 화면을 새로 고쳐 현재 상태를 확인해 주세요.",
  "not-confirmed": "예약 확정 상태만 처리할 수 있어요. 화면을 새로 고쳐 현재 상태를 확인해 주세요.",
  "not-started": "회차 시작일부터 노쇼로 처리할 수 있어요.",
  "not-ended": "회차 마지막 날부터 이용 완료로 처리할 수 있어요.",
  unavailable:
    "지금은 처리할 수 없어요. 화면을 새로 고쳐 상태가 바뀌었는지 확인한 뒤 다시 시도해 주세요.",
};

const doneParams: Record<BookingStatusAction, string> = {
  cancel: "canceled",
  complete: "completed",
  "no-show": "noshow",
};

export async function changeBookingStatus(
  bookingUuid: string,
  action: BookingStatusAction,
  cancelReason = "",
): Promise<BookingActionState> {
  if (typeof bookingUuid !== "string" || !UUID_PATTERN.test(bookingUuid)) {
    return { ok: false, message: failureMessages["not-found"] };
  }
  if (!(action in doneParams)) return { ok: false, message: failureMessages.invalid };

  const reason = typeof cancelReason === "string" ? cancelReason.trim() : "";
  if (action === "cancel" && (reason.length === 0 || reason.length > CANCEL_REASON_MAX)) {
    return { ok: false, message: failureMessages.invalid };
  }

  const session = await getOperatorSession();
  if (!session) return { ok: false, message: failureMessages.unauthorized };

  const result =
    action === "cancel"
      ? await cancelBookingByOperator(session, bookingUuid, reason)
      : action === "complete"
        ? await completeBooking(session, bookingUuid)
        : await markBookingNoShow(session, bookingUuid);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingUuid}`);
  redirect(`/bookings/${bookingUuid}?done=${doneParams[action]}`, RedirectType.replace);
}
