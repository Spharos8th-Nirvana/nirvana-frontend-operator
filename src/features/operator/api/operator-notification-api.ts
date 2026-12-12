import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import type {
  NotificationItem,
  NotificationPage,
  NotificationTargetType,
} from "@/features/operator/notification/notification-types";

type OperatorSession = { accessToken: string };

export type NotificationFailure = "not-found" | "unauthorized" | "unavailable";

/**
 * 알림 API (notification 서비스, 사용자와 같은 주소). 백엔드가 로그인한 운영자 본인의 알림만 돌려주고 고칩니다.
 * 운영자가 받는 알림: 사찰 운영 상태 변경(TEMPLE), 관리자 프로그램 중지(PROGRAM), 댓글(POST)
 */

/** 전체 알림 페이지 한 번에 보여 줄 개수 */
export const NOTIFICATION_PAGE_SIZE = 20;

const targetTypes = new Set<string>(["BOOKING", "REFUND", "TEMPLE", "PROGRAM", "POST"]);

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object";

function dataOf(response: unknown): unknown {
  return isRecord(response) && response.success === true ? response.data : undefined;
}

function toNotification(item: unknown): NotificationItem | null {
  if (!isRecord(item)) return null;
  const { notificationUuid, typeCode, title, content, targetType, targetUuid, read, createdAt } =
    item;
  if (
    typeof notificationUuid !== "string" ||
    typeof typeCode !== "string" ||
    typeof title !== "string" ||
    typeof content !== "string" ||
    typeof createdAt !== "string"
  ) {
    return null;
  }
  return {
    notificationUuid,
    typeCode,
    title,
    content,
    targetType:
      typeof targetType === "string" && targetTypes.has(targetType)
        ? (targetType as NotificationTargetType)
        : null,
    targetUuid: typeof targetUuid === "string" ? targetUuid : null,
    read: read === true,
    createdAt,
  };
}

function toFailure(error: unknown, label: string): NotificationFailure {
  if (error instanceof ApiError && error.status === 401) return "unauthorized";
  if (error instanceof ApiError && (error.status === 400 || error.status === 404)) {
    return "not-found";
  }
  console.error(
    `[notification] ${label} 실패`,
    error instanceof ApiError
      ? { status: error.status, code: error.code ?? "UNKNOWN" }
      : { name: (error as Error)?.name },
  );
  return "unavailable";
}

/** 내 알림 목록 (최신순). page는 0부터 */
export async function getMyNotifications(
  session: OperatorSession,
  page: number,
  size: number = NOTIFICATION_PAGE_SIZE,
): Promise<{ kind: "ok"; page: NotificationPage } | { kind: NotificationFailure }> {
  const query = new URLSearchParams({ page: String(page), size: String(size) });
  try {
    const data = dataOf(
      await serverApiRequest<unknown>(`/api/v1/notifications?${query}`, requestInit(session)),
    );
    if (!isRecord(data) || !Array.isArray(data.content)) return { kind: "unavailable" };
    const items = data.content.map(toNotification);
    if (items.some((item) => item === null)) return { kind: "unavailable" };
    return {
      kind: "ok",
      page: {
        content: items as NotificationItem[],
        totalPages: typeof data.totalPages === "number" ? data.totalPages : 1,
      },
    };
  } catch (error) {
    return { kind: toFailure(error, "알림 목록") };
  }
}

/** 안 읽은 알림 수 */
export async function getUnreadNotificationCount(
  session: OperatorSession,
): Promise<{ kind: "ok"; count: number } | { kind: NotificationFailure }> {
  try {
    const data = dataOf(
      await serverApiRequest<unknown>("/api/v1/notifications/unread-count", requestInit(session)),
    );
    if (!isRecord(data) || typeof data.unreadCount !== "number") return { kind: "unavailable" };
    return { kind: "ok", count: data.unreadCount };
  } catch (error) {
    return { kind: toFailure(error, "안 읽은 알림 수") };
  }
}

/** 알림 하나 읽음 (이미 읽었어도 성공). 읽은 알림을 돌려줍니다 */
export async function readNotification(
  session: OperatorSession,
  notificationUuid: string,
): Promise<{ kind: "ok"; notification: NotificationItem } | { kind: NotificationFailure }> {
  try {
    const notification = toNotification(
      dataOf(
        await serverApiRequest<unknown>(
          `/api/v1/notifications/${encodeURIComponent(notificationUuid)}/read`,
          requestInit(session, { method: "PATCH" }),
        ),
      ),
    );
    return notification ? { kind: "ok", notification } : { kind: "unavailable" };
  } catch (error) {
    return { kind: toFailure(error, "알림 읽음") };
  }
}

/** 모든 알림 읽음 */
export async function readAllNotifications(
  session: OperatorSession,
): Promise<{ kind: "ok" } | { kind: NotificationFailure }> {
  try {
    await serverApiRequest<unknown>(
      "/api/v1/notifications/read-all",
      requestInit(session, { method: "PATCH" }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toFailure(error, "모두 읽음") };
  }
}
