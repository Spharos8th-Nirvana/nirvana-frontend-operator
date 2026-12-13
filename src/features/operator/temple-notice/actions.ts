"use server";

/**
 * 사찰 공지 열기·쓰기·수정·삭제
 * - 사찰 UUID는 화면에서 받지 않고, 로그인한 운영자의 사찰을 서버에서 다시 찾습니다
 * - 공지 관리 권한은 백엔드가 최종 확인합니다 (없으면 403)
 */
import { revalidatePath } from "next/cache";
import { RedirectType, redirect } from "next/navigation";

import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import {
  createNotice,
  deleteNotice,
  openNoticeBoard,
  updateNotice,
  type NoticeFailure,
  type SaveNoticeFailure,
} from "@/features/operator/api/operator-temple-notice-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import { noticeTextToHtml, validateNoticeForm, type NoticeFormErrors } from "./notice-form";

export type NoticeFormState = { message: string; errors?: NoticeFormErrors };
export type NoticeActionResult = { ok: false; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureMessages: Record<SaveNoticeFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "empty-content": "내용을 입력해 주세요. 글자가 없는 내용은 저장되지 않아요.",
  "board-inactive": "공지 게시판이 꺼져 있어 쓸 수 없어요.",
  "board-missing": "공지 게시판이 아직 없어요. 공지사항 화면에서 게시판을 먼저 열어 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "공지 관리 권한이 없어요. 사찰 대표 운영자에게 권한을 요청해 주세요.",
  "not-found": "공지를 찾을 수 없어요. 이미 지워졌을 수 있어요.",
  unavailable: "지금은 처리할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");

async function sessionAndTemple() {
  const session = await getOperatorSession();
  if (!session) return { ok: false, error: failureMessages.unauthorized } as const;
  const templeResult = await getMyTemple(session);
  if (templeResult.kind !== "ok") {
    return {
      ok: false,
      error: "사찰 정보를 확인하지 못했어요. 새로고침 후 다시 시도해 주세요.",
    } as const;
  }
  return { ok: true, session, templeUuid: templeResult.temple.templeUuid } as const;
}

/** 공지 게시판 열기 (NOTICE 탭 만들기) */
export async function openNoticeBoardAction(): Promise<NoticeActionResult> {
  const context = await sessionAndTemple();
  if (!context.ok) return { ok: false, message: context.error };

  const result = await openNoticeBoard(context.session, context.templeUuid);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath("/notices");
  redirect("/notices?opened=1", RedirectType.replace);
}

/** 공지 쓰기·수정. postUuid가 있으면 수정입니다 */
export async function saveNotice(
  postUuid: string | null,
  _previous: NoticeFormState,
  formData: FormData,
): Promise<NoticeFormState> {
  const values = { title: text(formData.get("title")), content: text(formData.get("content")) };
  const errors = validateNoticeForm(values);
  if (Object.keys(errors).length > 0) {
    return { message: "입력한 내용을 다시 확인해 주세요.", errors };
  }
  if (postUuid !== null && !UUID_PATTERN.test(postUuid)) {
    return { message: failureMessages["not-found"] };
  }

  const notice = { title: values.title.trim(), content: noticeTextToHtml(values.content) };
  let result: { kind: "ok" } | { kind: SaveNoticeFailure };

  if (postUuid) {
    const session = await getOperatorSession();
    if (!session) return { message: failureMessages.unauthorized };
    result = await updateNotice(session, postUuid, notice);
  } else {
    const context = await sessionAndTemple();
    if (!context.ok) return { message: context.error };
    result = await createNotice(context.session, context.templeUuid, notice);
  }

  if (result.kind !== "ok") return { message: failureMessages[result.kind] };

  revalidatePath("/notices");
  redirect(postUuid ? "/notices?saved=updated" : "/notices?saved=created", RedirectType.replace);
}

/** 공지 삭제 */
export async function removeNotice(postUuid: string): Promise<NoticeActionResult> {
  if (typeof postUuid !== "string" || !UUID_PATTERN.test(postUuid)) {
    return { ok: false, message: failureMessages["not-found"] };
  }
  const session = await getOperatorSession();
  if (!session) return { ok: false, message: failureMessages.unauthorized };

  const result: { kind: "ok" } | { kind: NoticeFailure } = await deleteNotice(session, postUuid);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath("/notices");
  redirect("/notices?deleted=1", RedirectType.replace);
}
