"use server";

/** 프로그램 판매 시작 · 중지. 사진 · 관리자 중지 · 진행 중 예약 확인은 백엔드가 최종으로 합니다 */
import { revalidatePath } from "next/cache";

import {
  changeProgramStatus,
  type ChangeStatusFailure,
  type ProgramSaleStatus,
} from "@/features/operator/api/operator-program-status-api";
import { getOperatorSession } from "@/features/operator/auth/session";

export type StatusActionResult = { ok: true } | { ok: false; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureMessages: Record<ChangeStatusFailure, string> = {
  "image-required": "판매하려면 사진이 1장 이상 있어야 해요. 사진을 먼저 올려 주세요.",
  "admin-suspended":
    "관리자가 판매를 멈춘 프로그램이라 다시 판매할 수 없어요. 관리자에게 문의해 주세요.",
  "ongoing-bookings": "진행 중인 예약이 있어 판매를 중지할 수 없어요.",
  invalid: "요청이 올바르지 않아요. 새로고침 후 다시 시도해 주세요.",
  "not-found": "프로그램을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "판매 상태는 사찰 대표 운영자만 바꿀 수 있어요.",
  unavailable: "지금은 바꿀 수 없어요. 잠시 후 다시 시도해 주세요.",
};

export async function changeProgramSaleStatus(
  programUuid: string,
  status: ProgramSaleStatus,
): Promise<StatusActionResult> {
  if (typeof programUuid !== "string" || !UUID_PATTERN.test(programUuid)) {
    return { ok: false, message: failureMessages["not-found"] };
  }
  if (status !== "ACTIVE" && status !== "SUSPENDED") {
    return { ok: false, message: failureMessages.invalid };
  }

  const session = await getOperatorSession();
  if (!session) return { ok: false, message: failureMessages.unauthorized };

  const result = await changeProgramStatus(session, programUuid, status);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath(`/programs/${programUuid}`);
  revalidatePath("/programs");
  return { ok: true };
}
