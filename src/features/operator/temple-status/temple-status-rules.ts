/**
 * 사찰 운영 상태 바꾸기 규칙 (화면과 서버가 함께 씁니다)
 * program-temple TempleStatus.canChangeTo 와 같은 규칙입니다.
 * - 준비 중 → 운영 중 · 운영 종료
 * - 운영 중 → 운영 쉼 · 운영 종료
 * - 운영 쉼 → 운영 중 · 운영 종료
 * - 운영 종료 → 바꿀 수 없음
 */
import type { TempleStatus } from "@/features/operator/api/operator-temple-api";

/** 변경 사유 최대 길이 (TempleInputLimits.STATUS_REASON_MAX) */
export const TEMPLE_STATUS_REASON_MAX = 255;

export const templeStatusTransitions: Record<TempleStatus, TempleStatus[]> = {
  PREPARING: ["ACTIVE", "CLOSED"],
  ACTIVE: ["INACTIVE", "CLOSED"],
  INACTIVE: ["ACTIVE", "CLOSED"],
  CLOSED: [],
};

export function canChangeTempleStatus(from: TempleStatus, to: TempleStatus) {
  return templeStatusTransitions[from].includes(to);
}

/** 지금 상태 설명 */
export const templeStatusDescriptions: Record<TempleStatus, string> = {
  PREPARING:
    "준비 중에는 사용자 사이트에 사찰이 보이지 않아요. 사찰 정보와 프로그램 준비가 끝나면 운영을 시작해 주세요.",
  ACTIVE: "사용자 사이트에 사찰이 보이고, 판매 중인 프로그램을 예약할 수 있어요.",
  INACTIVE: "사찰 정보는 사용자 사이트에 보이지만, 프로그램은 보이지 않고 예약도 받지 않아요.",
  CLOSED: "운영을 종료한 사찰이에요. 상태를 다시 바꿀 수 없어요.",
};

/** 바꿀 상태별 버튼 이름. 운영 중은 지금 상태에 따라 "시작" 또는 "다시 시작" */
export function templeStatusActionLabel(from: TempleStatus, to: TempleStatus) {
  if (to === "ACTIVE") return from === "INACTIVE" ? "운영 다시 시작" : "운영 시작";
  if (to === "INACTIVE") return "운영 쉬기";
  if (to === "CLOSED") return "운영 종료";
  return "상태 바꾸기";
}

/** 확인 칸에 보여 줄 안내 */
export const templeStatusConfirmMessages: Partial<Record<TempleStatus, string>> = {
  ACTIVE: "사용자 사이트에 사찰이 보이고, 판매 중으로 둔 프로그램을 예약할 수 있게 돼요.",
  INACTIVE:
    "프로그램이 사용자 사이트에서 숨겨지고 예약을 받지 않아요. 판매 중인 프로그램이나 결제 대기·확정 예약이 있으면 쉴 수 없어요.",
  CLOSED:
    "운영 종료는 되돌릴 수 없어요. 사용자 사이트에서 사찰이 사라져요. 결제 대기·확정 예약이 있으면 종료할 수 없어요.",
};
