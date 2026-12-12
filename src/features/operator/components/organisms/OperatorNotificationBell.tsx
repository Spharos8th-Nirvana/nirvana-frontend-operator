"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { OperatorNotificationRow } from "@/features/operator/components/molecules/OperatorNotificationRow";
import {
  getRecentNotificationsAction,
  getUnreadNotificationCountAction,
} from "@/features/operator/notification/actions";
import {
  NOTIFICATIONS_CHANGED_EVENT,
  type NotificationItem,
} from "@/features/operator/notification/notification-types";
import { useNotificationActions } from "@/features/operator/notification/use-notification-actions";

/**
 * 헤더 알림 버튼: 안 읽은 수 + 누르면 최근 알림 창 (페이지 이동 없음).
 * 휴대폰에서는 아래에서 올라온 창, 넓은 화면에서는 헤더 오른쪽 아래 창으로 보여 줍니다.
 * 숫자는 페이지를 옮기거나 알림을 읽으면 다시 불러옵니다. (실시간은 아님)
 */
export function OperatorNotificationBell() {
  const pathname = usePathname();
  const panelId = useId();
  const titleId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // 창을 연 주소. 다른 주소로 옮기면 저절로 닫힌 것으로 봅니다
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const isOpen = openedAt === pathname;

  const close = useCallback((returnFocus = false) => {
    setOpenedAt(null);
    if (returnFocus) buttonRef.current?.focus();
  }, []);
  const { open, readAll, message, openingUuid, isPending } = useNotificationActions(() => close());

  const loadCount = useCallback(() => {
    void getUnreadNotificationCountAction().then(setUnreadCount);
  }, []);
  const loadList = useCallback(() => {
    void getRecentNotificationsAction().then((items) => {
      setNotifications(items ?? []);
      setLoadFailed(items === null);
    });
  }, []);

  // 페이지를 옮길 때마다 숫자를 다시 불러옵니다
  useEffect(() => {
    loadCount();
  }, [loadCount, pathname]);

  // 알림을 읽으면 숫자와 (열려 있으면) 목록을 다시 불러옵니다
  useEffect(() => {
    const reload = () => {
      loadCount();
      if (isOpen) loadList();
    };
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, reload);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, reload);
  }, [isOpen, loadCount, loadList]);

  // 열려 있을 때: 창 밖을 누르거나 Esc를 누르면 닫습니다. 열리면 창으로 초점을 옮깁니다
  useEffect(() => {
    if (!isOpen) return;
    panelRef.current?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, close]);

  const toggle = () => {
    if (isOpen) {
      close();
      return;
    }
    setOpenedAt(pathname);
    loadList();
  };

  const hasUnread = (unreadCount ?? 0) > 0 || (notifications?.some((item) => !item.read) ?? false);

  const panel = (
    <>
      {/* 휴대폰: 뒤를 어둡게 */}
      <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/30 sm:hidden" />
      <div
        ref={panelRef}
        id={panelId}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-t-2xl bg-white text-zinc-900 shadow-lg outline-none sm:inset-x-auto sm:top-[4.5rem] sm:right-4 sm:bottom-auto sm:max-h-[min(70vh,520px)] sm:w-[380px] sm:rounded-xl sm:border sm:border-zinc-200"
      >
        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 px-5 py-4">
          <h2 id={titleId} className="font-semibold">
            알림
          </h2>
          <div className="flex items-center gap-4">
            {hasUnread && (
              <button
                type="button"
                onClick={readAll}
                disabled={isPending}
                className="cursor-pointer text-sm text-zinc-600 underline-offset-4 hover:text-emerald-800 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                모두 읽음
              </button>
            )}
            <button
              type="button"
              onClick={() => close(true)}
              aria-label="알림 닫기"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-lg text-zinc-600 hover:bg-zinc-100 sm:hidden"
            >
              ×
            </button>
          </div>
        </div>

        {message && (
          <p
            role={message.tone === "error" ? "alert" : "status"}
            className={`mx-5 mt-3 rounded-md px-4 py-3 text-sm break-keep ${
              message.tone === "error" ? "bg-red-50 text-red-800" : "bg-zinc-100 text-zinc-700"
            }`}
          >
            {message.text}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {notifications === null ? (
            <p role="status" className="px-5 py-10 text-center text-sm text-zinc-600">
              알림을 불러오는 중이에요…
            </p>
          ) : loadFailed ? (
            <p className="px-5 py-10 text-center text-sm text-zinc-600">
              알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.
            </p>
          ) : notifications.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-zinc-600">아직 받은 알림이 없어요.</p>
          ) : (
            <ul className="divide-y divide-zinc-200">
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
        </div>

        <Link
          href="/notifications"
          onClick={() => close()}
          className="block border-t border-zinc-200 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] text-center text-sm font-medium text-emerald-800 hover:bg-zinc-50 sm:pb-3.5"
        >
          전체 알림 보기
        </Link>
      </div>
    </>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={unreadCount ? `알림, 읽지 않은 알림 ${unreadCount}개` : "알림"}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        className="relative flex size-10 cursor-pointer items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadCount ? (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>
      {isOpen && createPortal(panel, document.body)}
    </>
  );
}
