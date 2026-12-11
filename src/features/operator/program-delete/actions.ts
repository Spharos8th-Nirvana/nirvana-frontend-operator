"use server";

/**
 * 프로그램 삭제
 * - 회차가 하나라도 남아 있으면 백엔드가 거절합니다 (PROGRAM_HAS_SCHEDULES)
 * - 백엔드는 판매 시작 전이거나 (예약 이력 없고 판매 시작 후 7일 이내)면 행째 지우고, 아니면 판매 중지로 남깁니다
 * - 응답(204)만으로는 어느 쪽인지 모르므로 다시 조회해 결과를 알려 줍니다
 */
import { revalidatePath } from "next/cache";
import { RedirectType, redirect } from "next/navigation";

import {
  deleteProgram,
  type DeleteProgramFailure,
} from "@/features/operator/api/operator-program-delete-api";
import { getMyProgram } from "@/features/operator/api/operator-schedule-api";
import { getOperatorSession } from "@/features/operator/auth/session";

export type DeleteProgramResult = { ok: false; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureMessages: Record<DeleteProgramFailure, string> = {
  "has-schedules":
    "회차가 남아 있어 지울 수 없어요. 지난 회차까지 모두 지운 뒤 다시 시도해 주세요. 지울 수 없는 회차가 있으면 대신 판매를 중지해 주세요.",
  "not-found": "프로그램을 찾을 수 없어요. 이미 지워졌을 수 있어요. 목록에서 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 프로그램을 지울 권한이 없어요.",
  unavailable: "지금은 지울 수 없어요. 잠시 후 다시 시도해 주세요.",
};

export async function removeProgram(programUuid: string): Promise<DeleteProgramResult> {
  if (typeof programUuid !== "string" || !UUID_PATTERN.test(programUuid)) {
    return { ok: false, message: failureMessages["not-found"] };
  }

  const session = await getOperatorSession();
  if (!session) return { ok: false, message: failureMessages.unauthorized };

  const result = await deleteProgram(session, programUuid);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath("/programs");
  revalidatePath(`/programs/${programUuid}`);

  // 지워졌으면 404, 판매 중지로 남았으면 그대로 조회됩니다
  const after = await getMyProgram(session, programUuid);
  if (after.kind === "ok") {
    redirect(`/programs/${programUuid}?deleteResult=suspended`, RedirectType.replace);
  }
  redirect(
    after.kind === "not-found" ? "/programs?deleted=1" : "/programs?deleted=check",
    RedirectType.replace,
  );
}
