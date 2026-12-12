import type { Metadata } from "next";

import { getMyNotifications } from "@/features/operator/api/operator-notification-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorNotificationList } from "@/features/operator/components/organisms/OperatorNotificationList";

export const metadata: Metadata = { title: "알림 · 사찰 운영자" };

const failureNotices = {
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  "not-found": "알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
  unavailable: "알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

/** 전체 알림 (?page=2처럼 페이지는 1부터) */
export default async function OperatorNotificationsPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ page?: string | string[] }> }>) {
  const session = await requireOperatorSession();
  const { page: pageParam } = await searchParams;
  const requested = Math.trunc(Number(Array.isArray(pageParam) ? pageParam[0] : pageParam));
  const page = Number.isFinite(requested) && requested > 1 ? requested : 1;
  const result = await getMyNotifications(session, page - 1);

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-3xl px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-bold">알림</h1>
      <p className="mt-2 text-sm break-keep text-zinc-600">
        사찰 운영 상태 변경, 관리자 프로그램 중지, 댓글 알림을 받아요.
      </p>

      {result.kind === "ok" ? (
        <OperatorNotificationList
          notifications={result.page.content}
          page={page}
          totalPages={result.page.totalPages}
        />
      ) : (
        <p role="status" className="mt-4 text-sm text-zinc-700">
          {failureNotices[result.kind]}
        </p>
      )}
    </main>
  );
}
