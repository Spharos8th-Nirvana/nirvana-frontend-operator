import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getBookingDetail } from "@/features/operator/api/operator-booking-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorBookingDetail } from "@/features/operator/components/organisms/OperatorBookingDetail";

export const metadata: Metadata = { title: "예약 상세 · 사찰 운영자" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const errorMessages = {
  "not-found": "예약을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 예약을 볼 권한이 없어요. 사찰 대표 운영자에게 문의해 주세요.",
  unavailable: "예약을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

type Params = { bookingUuid: string };

export default async function OperatorBookingDetailPage({
  params,
}: Readonly<{ params: Promise<Params> }>) {
  const { bookingUuid } = await params;
  if (!UUID_PATTERN.test(bookingUuid)) notFound();

  const session = await requireOperatorSession();
  const result = await getBookingDetail(session, bookingUuid);

  return (
    <main
      id="operator-main"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl min-w-0 px-4 py-8 sm:px-8"
    >
      <Link
        href="/bookings"
        className="text-sm font-medium text-emerald-900 underline underline-offset-2"
      >
        ← 예약 목록
      </Link>
      <h1 className="mt-3 text-2xl font-bold">예약 상세</h1>

      {result.kind === "ok" ? (
        <OperatorBookingDetail booking={result.booking} />
      ) : (
        <p
          role="status"
          className="mt-5 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          {errorMessages[result.kind]}
        </p>
      )}
    </main>
  );
}
