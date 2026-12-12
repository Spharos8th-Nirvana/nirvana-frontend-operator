"use server";

/**
 * 운영자 알림: 헤더 숫자 · 최근 알림 · 열기(읽음 처리 후 이동) · 모두 읽음
 * 갈 곳은 백엔드가 준 내 알림의 대상으로만 정합니다. (화면에서 넘긴 주소를 쓰지 않음)
 */
import { revalidatePath } from "next/cache";

import {
  getMyNotifications,
  getUnreadNotificationCount,
  readAllNotifications,
  readNotification,
} from "@/features/operator/api/operator-notification-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import type { NotificationItem, OpenNotificationResult } from "./notification-types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTIFICATIONS_PATH = "/notifications";
/** 알림 창에 보여 줄 최근 알림 개수 */
const RECENT_SIZE = 10;

const messages = {
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  "not-found": "알림을 찾을 수 없어요.",
  unavailable: "알림을 열지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

/** 헤더 알림 숫자. 로그인하지 않았거나 불러오지 못하면 null (숫자를 숨김) */
export async function getUnreadNotificationCountAction(): Promise<number | null> {
  const session = await getOperatorSession();
  if (!session) return null;
  const result = await getUnreadNotificationCount(session);
  return result.kind === "ok" ? result.count : null;
}

/** 헤더 알림 창: 최근 알림 10개. 불러오지 못하면 null */
export async function getRecentNotificationsAction(): Promise<NotificationItem[] | null> {
  const session = await getOperatorSession();
  if (!session) return null;
  const result = await getMyNotifications(session, 0, RECENT_SIZE);
  return result.kind === "ok" ? result.page.content : null;
}

function resolveHref(notification: NotificationItem): OpenNotificationResult {
  const uuid = notification.targetUuid ? encodeURIComponent(notification.targetUuid) : null;
  switch (notification.targetType) {
    case "TEMPLE":
      return { ok: true, href: "/temple" };
    case "PROGRAM":
      return uuid ? { ok: true, href: `/programs/${uuid}` } : { ok: true, href: "/programs" };
    case "BOOKING":
      return uuid ? { ok: true, href: `/bookings/${uuid}` } : { ok: true, href: "/bookings" };
    case "POST":
      return {
        ok: true,
        href: null,
        message: "읽음으로 바꿨어요. 글은 사용자 사이트 커뮤니티에서 볼 수 있어요.",
      };
    default:
      return { ok: true, href: null, message: "읽음으로 바꿨어요." };
  }
}

/** 알림을 읽음으로 바꾸고 갈 곳을 돌려줍니다 */
export async function openNotificationAction(
  notificationUuid: string,
): Promise<OpenNotificationResult> {
  if (typeof notificationUuid !== "string" || !UUID_PATTERN.test(notificationUuid)) {
    return { ok: false, message: messages["not-found"] };
  }
  const session = await getOperatorSession();
  if (!session) return { ok: false, message: messages.unauthorized };

  const result = await readNotification(session, notificationUuid);
  if (result.kind !== "ok") return { ok: false, message: messages[result.kind] };

  revalidatePath(NOTIFICATIONS_PATH);
  return resolveHref(result.notification);
}

/** 모든 알림 읽음 */
export async function readAllNotificationsAction(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  const session = await getOperatorSession();
  if (!session) return { ok: false, message: messages.unauthorized };

  const result = await readAllNotifications(session);
  if (result.kind !== "ok") {
    return {
      ok: false,
      message:
        result.kind === "unauthorized"
          ? messages.unauthorized
          : "모두 읽음으로 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.",
    };
  }
  revalidatePath(NOTIFICATIONS_PATH);
  return { ok: true };
}
