import type { Metadata } from "next";

import { getTempleBookings } from "@/features/operator/api/operator-booking-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { toBookingSearch } from "@/features/operator/booking/booking-search";
import { OperatorBookingList } from "@/features/operator/components/organisms/OperatorBookingList";

export const metadata: Metadata = { title: "예약 · 사찰 운영자" };

const templeMessages = {
  "not-registered": "사찰을 먼저 등록해야 예약을 볼 수 있어요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "사찰 정보를 볼 권한이 없어요.",
  unavailable: "사찰 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

const bookingMessages = {
  invalid: "검색 조건을 확인해 주세요. 체험 시작일 '까지'는 '부터'와 같거나 뒤여야 해요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "예약을 볼 권한이 없어요. 사찰 대표 운영자에게 문의해 주세요.",
  unavailable: "예약 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

export default async function OperatorBookingsPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | undefined>> }>) {
  const session = await requireOperatorSession();
  const search = toBookingSearch(await searchParams);

  // 예약 목록은 사찰 번호로 조회하므로 내 사찰을 먼저 확인합니다
  const templeResult = await getMyTemple(session);
  const bookingResult =
    templeResult.kind === "ok"
      ? await getTempleBookings(session, templeResult.temple.templeUuid, search)
      : null;

  return (
    <main
      id="operator-main"
      tabIndex={-1}
      className="mx-auto w-full max-w-5xl min-w-0 px-4 py-8 sm:px-8"
    >
      <h1 className="text-2xl font-bold">예약</h1>
      <p className="mt-1 text-sm break-keep text-zinc-600">
        우리 사찰 예약을 최근 신청순으로 보여요. 예약자 이름은 일부 가려서 보여요.
      </p>

      {templeResult.kind !== "ok" ? (
        <p
          role="status"
          className="mt-5 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          {templeMessages[templeResult.kind]}
        </p>
      ) : bookingResult?.kind === "ok" ? (
        <OperatorBookingList
          bookings={bookingResult.bookings}
          search={search}
          page={bookingResult.page}
          totalPages={bookingResult.totalPages}
          totalElements={bookingResult.totalElements}
        />
      ) : bookingResult?.kind === "invalid" ? (
        <>
          <p
            role="alert"
            className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm break-keep text-red-800"
          >
            {bookingMessages.invalid}
          </p>
          {/* 조건을 고칠 수 있게 검색 칸은 그대로 보여 줍니다 */}
          <OperatorBookingList
            bookings={[]}
            search={search}
            page={0}
            totalPages={0}
            totalElements={0}
          />
        </>
      ) : (
        <p
          role="status"
          className="mt-5 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          {bookingMessages[bookingResult?.kind ?? "unavailable"]}
        </p>
      )}
    </main>
  );
}
