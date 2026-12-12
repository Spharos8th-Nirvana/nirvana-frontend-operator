"use client";

import Link from "next/link";

import { OperatorNotificationRow } from "@/features/operator/components/molecules/OperatorNotificationRow";
import type { NotificationItem } from "@/features/operator/notification/notification-types";
import { useNotificationActions } from "@/features/operator/notification/use-notification-actions";

function pageHref(page: number) {
  return page <= 1 ? "/notifications" : `/notifications?page=${page}`;
}

/** 전체 알림 목록: 누르면 읽음 처리 후 해당 화면으로, 모두 읽음, 이전·다음 */
export function OperatorNotificationList({
  notifications,
  page,
  totalPages,
}: Readonly<{
  notifications: NotificationItem[];
  /** 지금 페이지 (1부터) */
  page: number;
  totalPages: number;
}>) {
  const { open, readAll, message, openingUuid, isPending } = useNotificationActions();
  const hasUnread = notifications.some((notification) => !notification.read);

  return (
    <section aria-label="알림 목록" className="mt-6">
      {hasUnread && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={readAll}
            disabled={isPending}
            className="cursor-pointer rounded-md border border-zinc-400 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            모두 읽음
          </button>
        </div>
      )}

      {message && (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={`mt-4 rounded-md px-4 py-3 text-sm break-keep ${
            message.tone === "error" ? "bg-red-50 text-red-800" : "bg-zinc-100 text-zinc-700"
          }`}
        >
          {message.text}
        </p>
      )}

      {notifications.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-12 text-center text-sm text-zinc-600">
          아직 받은 알림이 없어요.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {notifications.map((notification) => (
            <li key={notification.notificationUuid}>
              <OperatorNotificationRow
                notification={notification}
                onOpen={open}
                disabled={isPending}
                busy={openingUuid === notification.notificationUuid}
              />
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="알림 페이지"
          className="mt-6 flex items-center justify-center gap-4 text-sm"
        >
          {page > 1 ? (
            <Link
              href={pageHref(page - 1)}
              className="font-medium text-emerald-800 underline-offset-4 hover:underline"
            >
              이전
            </Link>
          ) : (
            <span className="text-zinc-400">이전</span>
          )}
          <span className="text-zinc-600 tabular-nums">
            {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={pageHref(page + 1)}
              className="font-medium text-emerald-800 underline-offset-4 hover:underline"
            >
              다음
            </Link>
          ) : (
            <span className="text-zinc-400">다음</span>
          )}
        </nav>
      )}
    </section>
  );
}
