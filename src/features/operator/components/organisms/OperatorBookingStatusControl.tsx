"use client";

import { useState, useTransition, type FormEvent } from "react";

import type { BookingStatus } from "@/features/operator/booking/booking-search";
import {
  changeBookingStatus,
  type BookingStatusAction,
} from "@/features/operator/booking-status/actions";

type Props = {
  bookingUuid: string;
  status: BookingStatus;
  startDate: string | null;
  endDate: string | null;
  /** 오늘(한국 날짜) "YYYY-MM-DD" */
  today: string;
};

const CANCEL_REASON_MAX = 255;

const confirmQuestions: Record<Exclude<BookingStatusAction, "cancel">, string> = {
  complete: "이용 완료로 바꿀까요?\n\n바꾼 뒤에는 되돌릴 수 없어요.",
  "no-show": "노쇼로 바꿀까요?\n\n환불과 좌석 반환은 하지 않아요. 바꾼 뒤에는 되돌릴 수 없어요.",
};

export function OperatorBookingStatusControl({
  bookingUuid,
  status,
  startDate,
  endDate,
  today,
}: Props) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const cancelable = status === "PENDING_PAYMENT" || status === "CONFIRMED";
  const confirmed = status === "CONFIRMED";
  // 화면에서 미리 알려 주는 날짜 조건 (최종 확인은 백엔드)
  const started = startDate !== null && today >= startDate;
  const ended = (endDate ?? startDate) !== null && today >= (endDate ?? startDate ?? "");

  if (!cancelable) {
    return (
      <section
        aria-labelledby="booking-action-title"
        className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <h2 id="booking-action-title" className="font-semibold">
          예약 처리
        </h2>
        <p className="mt-2 text-sm break-keep text-zinc-600">
          이미 처리가 끝난 예약이라 바꿀 수 있는 작업이 없어요.
        </p>
      </section>
    );
  }

  function run(action: BookingStatusAction, cancelReason?: string) {
    setMessage("");
    startTransition(async () => {
      // 성공하면 서버가 상세 화면으로 다시 보냅니다. 돌아온 값이 있으면 실패예요
      const result = await changeBookingStatus(bookingUuid, action, cancelReason);
      setMessage(result.message);
    });
  }

  function handleSimple(action: Exclude<BookingStatusAction, "cancel">) {
    if (!window.confirm(confirmQuestions[action])) return;
    run(action);
  }

  function handleCancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setMessage("취소 사유를 적어 주세요.");
      return;
    }
    const refundText = confirmed
      ? "예약 확정 건이라 결제 금액을 전액 환불해요."
      : "결제 전 예약이라 환불할 금액은 없어요.";
    if (!window.confirm(`이 예약을 취소할까요?\n\n${refundText} 취소한 뒤에는 되돌릴 수 없어요.`)) {
      return;
    }
    run("cancel", trimmed);
  }

  const buttonBase =
    "rounded-md px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60";

  return (
    <section
      aria-labelledby="booking-action-title"
      className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
    >
      <h2 id="booking-action-title" className="font-semibold">
        예약 처리
      </h2>

      {confirmed && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleSimple("complete")}
              disabled={pending || !ended}
              className={`${buttonBase} bg-emerald-800 text-white hover:bg-emerald-900 focus-visible:outline-emerald-800`}
            >
              이용 완료
            </button>
            <button
              type="button"
              onClick={() => handleSimple("no-show")}
              disabled={pending || !started}
              className={`${buttonBase} border border-zinc-500 text-zinc-800 hover:bg-zinc-50 focus-visible:outline-emerald-800`}
            >
              노쇼
            </button>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm break-keep text-zinc-600">
            <li>
              이용 완료는 회차 마지막 날부터 누를 수 있어요.
              {!ended && " 아직 회차가 끝나지 않았어요."}
            </li>
            <li>
              노쇼는 회차 시작일부터 누를 수 있어요. 환불과 좌석 반환은 하지 않아요.
              {!started && " 아직 회차가 시작되지 않았어요."}
            </li>
          </ul>
        </div>
      )}

      <div className="mt-4 border-t border-zinc-100 pt-4">
        {cancelOpen ? (
          <form onSubmit={handleCancel} className="space-y-2">
            <label
              htmlFor="booking-cancel-reason"
              className="block text-sm font-medium text-zinc-700"
            >
              취소 사유 (상태 이력에 남아요)
            </label>
            <textarea
              id="booking-cancel-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={CANCEL_REASON_MAX}
              rows={3}
              required
              className="w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-emerald-800"
            />
            <p className="text-xs text-zinc-600 tabular-nums">
              {reason.length}/{CANCEL_REASON_MAX}
            </p>
            <p className="text-sm break-keep text-zinc-700">
              {confirmed
                ? "예약 확정 건은 결제 금액을 전액 환불해요."
                : "결제 전 예약이라 환불할 금액은 없어요."}{" "}
              회차가 시작된 뒤에도 취소할 수 있어요.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={pending}
                className={`${buttonBase} border border-red-700 text-red-800 hover:bg-red-50 focus-visible:outline-red-700`}
              >
                {pending ? "처리하는 중…" : "예약 취소"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCancelOpen(false);
                  setReason("");
                  setMessage("");
                }}
                disabled={pending}
                className={`${buttonBase} border border-zinc-400 font-medium text-zinc-800 hover:bg-zinc-50 focus-visible:outline-emerald-800`}
              >
                닫기
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            disabled={pending}
            className={`${buttonBase} border border-red-700 text-red-800 hover:bg-red-50 focus-visible:outline-red-700`}
          >
            사찰 측 예약 취소…
          </button>
        )}
      </div>

      {message && (
        <p
          role="alert"
          className="mt-3 rounded-md bg-red-50 px-4 py-3 text-sm break-keep text-red-800"
        >
          {message}
        </p>
      )}
    </section>
  );
}
