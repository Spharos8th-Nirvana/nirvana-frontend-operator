"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { openNotificationAction, readAllNotificationsAction } from "./actions";
import { NOTIFICATIONS_CHANGED_EVENT } from "./notification-types";

/** 헤더 숫자·알림 창을 다시 불러오게 알립니다 */
function notifyChanged() {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

export type NotificationMessage = { tone: "info" | "error"; text: string } | null;

/**
 * 알림 열기(읽음 처리 후 해당 화면으로)와 모두 읽음.
 * onNavigate: 다른 화면으로 가기 직전에 부름 (알림 창 닫기)
 */
export function useNotificationActions(onNavigate?: () => void) {
  const router = useRouter();
  const [message, setMessage] = useState<NotificationMessage>(null);
  const [openingUuid, setOpeningUuid] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const open = (notificationUuid: string) => {
    if (isPending) return;
    setMessage(null);
    setOpeningUuid(notificationUuid);
    startTransition(async () => {
      const result = await openNotificationAction(notificationUuid);
      setOpeningUuid(null);
      notifyChanged();
      if (!("message" in result)) {
        onNavigate?.();
        router.push(result.href);
        return;
      }
      setMessage({ tone: result.ok ? "info" : "error", text: result.message });
      router.refresh();
    });
  };

  const readAll = () => {
    if (isPending) return;
    setMessage(null);
    startTransition(async () => {
      const result = await readAllNotificationsAction();
      if (!result.ok) {
        setMessage({ tone: "error", text: result.message });
        return;
      }
      notifyChanged();
      router.refresh();
    });
  };

  return { open, readAll, message, openingUuid, isPending };
}
