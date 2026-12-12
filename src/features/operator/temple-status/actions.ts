"use server";

/**
 * 사찰 운영 상태 바꾸기
 * 사찰 번호와 지금 상태는 늘 서버에서 내 사찰을 다시 조회해 씁니다. 화면이 보낸 값은 바꿀 상태와 사유뿐입니다.
 */
import { revalidatePath } from "next/cache";

import { getMyTemple, type TempleStatus } from "@/features/operator/api/operator-temple-api";
import {
  changeTempleStatus,
  type ChangeTempleStatusFailure,
} from "@/features/operator/api/operator-temple-status-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import { TEMPLE_STATUS_REASON_MAX, canChangeTempleStatus } from "./temple-status-rules";

export type TempleStatusActionResult = { ok: true } | { ok: false; message: string };

const statuses = new Set<string>(["PREPARING", "ACTIVE", "INACTIVE", "CLOSED"]);

const messages: Record<ChangeTempleStatusFailure, string> = {
  "invalid-transition": "지금 상태에서는 그 상태로 바꿀 수 없어요. 새로고침해서 확인해 주세요.",
  "on-sale-programs":
    "판매 중인 프로그램이 있어 운영을 쉴 수 없어요. 프로그램 판매를 먼저 중지해 주세요.",
  "active-bookings": "결제 대기 또는 확정된 예약이 있어 바꿀 수 없어요. 예약을 먼저 정리해 주세요.",
  invalid: "입력한 내용을 확인해 주세요.",
  "not-found": "사찰 정보를 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "운영 상태는 사찰 대표 운영자만 바꿀 수 있어요.",
  unavailable: "지금은 운영 상태를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.",
};

export async function changeTempleStatusAction(
  target: TempleStatus,
  reason: string,
): Promise<TempleStatusActionResult> {
  if (typeof target !== "string" || !statuses.has(target) || typeof reason !== "string") {
    return { ok: false, message: messages.invalid };
  }
  const trimmedReason = reason.trim();
  if (trimmedReason.length > TEMPLE_STATUS_REASON_MAX) {
    return {
      ok: false,
      message: `변경 사유는 ${TEMPLE_STATUS_REASON_MAX}자 이하로 입력해 주세요.`,
    };
  }

  const session = await getOperatorSession();
  if (!session) return { ok: false, message: messages.unauthorized };

  const templeResult = await getMyTemple(session);
  if (templeResult.kind !== "ok") {
    return {
      ok: false,
      message:
        templeResult.kind === "unauthorized" || templeResult.kind === "forbidden"
          ? messages[templeResult.kind]
          : messages["not-found"],
    };
  }
  const { templeUuid, status } = templeResult.temple;
  if (!canChangeTempleStatus(status, target)) {
    return { ok: false, message: messages["invalid-transition"] };
  }

  const result = await changeTempleStatus(session, templeUuid, target, trimmedReason || null);
  if (result.kind !== "ok") return { ok: false, message: messages[result.kind] };

  revalidatePath("/temple");
  revalidatePath("/");
  return { ok: true };
}
