"use server";

/**
 * 예약자 연락처 보기
 * - 상세 화면은 가린 이름 · 전화 · 이메일만 받습니다
 * - 운영자가 '연락처 보기'를 눌렀을 때만 전체 값을 받아 옵니다 (서버 로그에는 남기지 않습니다)
 */
import {
  getBookingContact,
  type BookingContact,
  type BookingContactResult,
} from "@/features/operator/api/operator-booking-api";
import { getOperatorSession } from "@/features/operator/auth/session";

export type RevealContactResult =
  { ok: true; contact: BookingContact } | { ok: false; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureMessages: Record<Exclude<BookingContactResult["kind"], "ok">, string> = {
  "not-found": "예약을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "연락처를 볼 권한이 없어요. 사찰 대표 운영자에게 문의해 주세요.",
  unavailable: "연락처를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

export async function revealBookingContact(bookingUuid: string): Promise<RevealContactResult> {
  if (typeof bookingUuid !== "string" || !UUID_PATTERN.test(bookingUuid)) {
    return { ok: false, message: failureMessages["not-found"] };
  }

  const session = await getOperatorSession();
  if (!session) return { ok: false, message: failureMessages.unauthorized };

  const result = await getBookingContact(session, bookingUuid);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };
  return { ok: true, contact: result.contact };
}
