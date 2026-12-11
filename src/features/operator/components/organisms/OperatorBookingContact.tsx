"use client";

import { useState, useTransition } from "react";

import type { BookingContact } from "@/features/operator/api/operator-booking-api";
import { revealBookingContact } from "@/features/operator/booking/actions";

type Props = {
  bookingUuid: string;
  /** 백엔드가 가린 이름 · 전화 · 이메일 */
  maskedContact: BookingContact;
};

export function OperatorBookingContact({ bookingUuid, maskedContact }: Props) {
  const [fullContact, setFullContact] = useState<BookingContact | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const contact = fullContact ?? maskedContact;

  function handleReveal() {
    setMessage("");
    startTransition(async () => {
      const result = await revealBookingContact(bookingUuid);
      if (result.ok) setFullContact(result.contact);
      else setMessage(result.message);
    });
  }

  return (
    <section
      aria-labelledby="booking-contact-title"
      className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="booking-contact-title" className="font-semibold">
          예약자
        </h2>
        {fullContact ? (
          <button
            type="button"
            onClick={() => setFullContact(null)}
            className="rounded-md border border-zinc-400 px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
            연락처 가리기
          </button>
        ) : (
          <button
            type="button"
            onClick={handleReveal}
            disabled={pending}
            className="rounded-md border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {pending ? "불러오는 중…" : "연락처 보기"}
          </button>
        )}
      </div>

      <dl className="mt-3 grid min-w-0 gap-y-1 text-sm" aria-live="polite">
        <div className="flex min-w-0 gap-2">
          <dt className="w-14 shrink-0 text-zinc-600">이름</dt>
          <dd className="min-w-0 break-words text-zinc-900">{contact.name || "—"}</dd>
        </div>
        <div className="flex min-w-0 gap-2">
          <dt className="w-14 shrink-0 text-zinc-600">전화</dt>
          <dd className="min-w-0 break-words text-zinc-900 tabular-nums">
            {fullContact && contact.phone ? (
              <a href={`tel:${contact.phone}`} className="underline underline-offset-2">
                {contact.phone}
              </a>
            ) : (
              contact.phone || "—"
            )}
          </dd>
        </div>
        <div className="flex min-w-0 gap-2">
          <dt className="w-14 shrink-0 text-zinc-600">이메일</dt>
          <dd className="min-w-0 break-all text-zinc-900">{contact.email || "—"}</dd>
        </div>
      </dl>

      {!fullContact && (
        <p className="mt-2 text-xs break-keep text-zinc-600">
          개인정보 보호를 위해 일부를 가려서 보여요. 예약 안내가 필요할 때만 연락처를 열어 주세요.
        </p>
      )}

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
