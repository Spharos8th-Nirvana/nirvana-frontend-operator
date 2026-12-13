import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";

/**
 * 사찰 공지 (커뮤니티 서비스의 사찰 게시판 NOTICE 탭)
 * - 탭 확인·열기: /api/v1/temple-board-tabs/{templeUuid}/manage, POST /api/v1/temple-board-tabs/{templeUuid}
 * - 공지 목록·쓰기: /api/v1/temple-board-tabs/{templeUuid}/NOTICE/posts
 * - 공지 상세·수정·삭제: /api/v1/posts/{postUuid}
 * - 공지 관리 권한(noticeManage)은 백엔드가 Member 서비스에 물어 확인합니다. 없으면 403
 */

type OperatorSession = { accessToken: string };

export const NOTICE_BOARD_CODE = "NOTICE";
export const NOTICE_PAGE_SIZE = 20;

export type NoticeFailure = "unauthorized" | "forbidden" | "not-found" | "unavailable";

export type NoticeBoardResult =
  { kind: "ok"; board: { name: string; active: boolean } | null } | { kind: NoticeFailure };

export type NoticeSummary = {
  postUuid: string;
  title: string;
  authorName: string;
  publishedAt: string | null;
};

export type NoticeListResult =
  | {
      kind: "ok";
      notices: NoticeSummary[];
      page: number;
      totalPages: number;
      totalElements: number;
    }
  | { kind: NoticeFailure };

export type NoticeDetailResult =
  | { kind: "ok"; notice: { postUuid: string; title: string; content: string } }
  | { kind: NoticeFailure };

export type SaveNoticeFailure =
  NoticeFailure | "invalid" | "empty-content" | "board-inactive" | "board-missing";

type ApiEnvelope = { success?: unknown; data?: unknown } | null;

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

function jsonInit(session: OperatorSession, method: string, body: unknown): RequestInit {
  return requestInit(session, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const tabPath = (templeUuid: string) =>
  `/api/v1/temple-board-tabs/${encodeURIComponent(templeUuid)}`;
const noticePostsPath = (templeUuid: string) => `${tabPath(templeUuid)}/${NOTICE_BOARD_CODE}/posts`;
const postPath = (postUuid: string) => `/api/v1/posts/${encodeURIComponent(postUuid)}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const text = (value: unknown) => (typeof value === "string" ? value : "");

/** 공통 실패 분류. 서버 오류는 상태와 코드만 남깁니다 */
function toFailure(error: unknown, label: string): NoticeFailure {
  if (!(error instanceof ApiError)) return "unavailable";
  if (error.status === 401) return "unauthorized";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "not-found";
  if (error.status >= 500) {
    console.error(`[temple-notice] ${label} 실패`, {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
  }
  return "unavailable";
}

/** 공지 탭이 있는지: 관리용 탭 목록에서 NOTICE를 찾습니다. 없으면 board가 null */
export async function getNoticeBoard(
  session: OperatorSession,
  templeUuid: string,
): Promise<NoticeBoardResult> {
  try {
    const response = await serverApiRequest<ApiEnvelope>(
      `${tabPath(templeUuid)}/manage`,
      requestInit(session),
    );
    if (response?.success !== true || !Array.isArray(response.data)) {
      return { kind: "unavailable" };
    }
    const notice = response.data.find(
      (item) => isRecord(item) && item.boardCode === NOTICE_BOARD_CODE,
    );
    if (!isRecord(notice)) return { kind: "ok", board: null };
    return { kind: "ok", board: { name: text(notice.name), active: notice.active === true } };
  } catch (error) {
    return { kind: toFailure(error, "공지 탭 조회") };
  }
}

/** 공지 탭 열기. 이미 있으면(409 TEMPLE_BOARD_ALREADY_EXISTS) 열린 것으로 봅니다 */
export async function openNoticeBoard(
  session: OperatorSession,
  templeUuid: string,
): Promise<{ kind: "ok" } | { kind: NoticeFailure }> {
  try {
    await serverApiRequest<unknown>(
      tabPath(templeUuid),
      jsonInit(session, "POST", { boardCode: NOTICE_BOARD_CODE, name: "공지사항" }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 409 &&
      error.code === "TEMPLE_BOARD_ALREADY_EXISTS"
    ) {
      return { kind: "ok" };
    }
    return { kind: toFailure(error, "공지 탭 열기") };
  }
}

/** 공지 목록 (최신순, page는 0부터) */
export async function getNotices(
  session: OperatorSession,
  templeUuid: string,
  page: number,
): Promise<NoticeListResult> {
  const query = new URLSearchParams({
    page: String(page),
    size: String(NOTICE_PAGE_SIZE),
    sortBy: "LATEST",
  });
  try {
    const response = await serverApiRequest<ApiEnvelope>(
      `${noticePostsPath(templeUuid)}?${query}`,
      requestInit(session),
    );
    const data = response?.success === true && isRecord(response.data) ? response.data : null;
    if (!data || !Array.isArray(data.content)) return { kind: "unavailable" };

    const notices = data.content.filter(isRecord).map((item) => ({
      postUuid: text(item.postUuid),
      title: text(item.title),
      authorName: text(item.authorName),
      publishedAt: text(item.publishedAt) || null,
    }));
    return {
      kind: "ok",
      notices: notices.filter((notice) => notice.postUuid),
      page: typeof data.page === "number" ? data.page : page,
      totalPages: typeof data.totalPages === "number" ? data.totalPages : 0,
      totalElements: typeof data.totalElements === "number" ? data.totalElements : 0,
    };
  } catch (error) {
    return { kind: toFailure(error, "공지 목록 조회") };
  }
}

/** 공지 한 건. 숨김·삭제됐거나 공지 탭 글이 아니면 not-found */
export async function getNotice(
  session: OperatorSession,
  postUuid: string,
): Promise<NoticeDetailResult> {
  try {
    const response = await serverApiRequest<ApiEnvelope>(postPath(postUuid), requestInit(session));
    const data = response?.success === true && isRecord(response.data) ? response.data : null;
    if (!data) return { kind: "unavailable" };
    if (data.viewable !== true || data.boardCode !== NOTICE_BOARD_CODE) {
      return { kind: "not-found" };
    }
    return {
      kind: "ok",
      notice: { postUuid, title: text(data.title), content: text(data.content) },
    };
  } catch (error) {
    return { kind: toFailure(error, "공지 조회") };
  }
}

function toSaveFailure(error: unknown, label: string): SaveNoticeFailure {
  if (error instanceof ApiError) {
    if (error.code === "POST_CONTENT_EMPTY") return "empty-content";
    if (error.code === "TEMPLE_BOARD_INACTIVE") return "board-inactive";
    if (error.code === "TEMPLE_BOARD_NOT_FOUND") return "board-missing";
    if (error.status === 400) return "invalid";
  }
  return toFailure(error, label);
}

/** 공지 쓰기 (바로 공개) */
export async function createNotice(
  session: OperatorSession,
  templeUuid: string,
  notice: { title: string; content: string },
): Promise<{ kind: "ok" } | { kind: SaveNoticeFailure }> {
  try {
    await serverApiRequest<unknown>(
      noticePostsPath(templeUuid),
      jsonInit(session, "POST", { ...notice, status: "PUBLISHED" }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toSaveFailure(error, "공지 쓰기") };
  }
}

/** 공지 수정 (제목·본문을 통째로 바꿉니다) */
export async function updateNotice(
  session: OperatorSession,
  postUuid: string,
  notice: { title: string; content: string },
): Promise<{ kind: "ok" } | { kind: SaveNoticeFailure }> {
  try {
    await serverApiRequest<unknown>(postPath(postUuid), jsonInit(session, "PATCH", notice));
    return { kind: "ok" };
  } catch (error) {
    return { kind: toSaveFailure(error, "공지 수정") };
  }
}

/** 공지 삭제 */
export async function deleteNotice(
  session: OperatorSession,
  postUuid: string,
): Promise<{ kind: "ok" } | { kind: NoticeFailure }> {
  try {
    await serverApiRequest<unknown>(postPath(postUuid), requestInit(session, { method: "DELETE" }));
    return { kind: "ok" };
  } catch (error) {
    return { kind: toFailure(error, "공지 삭제") };
  }
}
