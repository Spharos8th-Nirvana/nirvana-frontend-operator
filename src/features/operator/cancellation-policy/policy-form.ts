/**
 * 사찰 취소 규정 입력값 검사 (화면과 서버가 함께 씁니다)
 * 백엔드 PUT /api/v1/temples/{templeUuid}/cancellation-policy 규칙
 * - 구간 1~10개, 기한(일 전) 0 이상 정수, 환불 비율 0~100 정수
 * - 같은 기한이 두 줄이면 400 DUPLICATE_POLICY_DEADLINE
 * - 기한이 가까울수록 환불이 낮아야 한다는 규칙은 없음 (사찰이 정함)
 */

export const POLICY_LIMITS = {
  rulesMax: 10,
  deadlineDaysMin: 0,
  // 백엔드 Integer 상한 (업무 규칙이 아니라 숫자 크기 한계)
  deadlineDaysMax: 2_147_483_647,
  refundRateMin: 0,
  refundRateMax: 100,
} as const;

export type PolicyRule = { deadlineDaysBefore: number; refundRate: number };

export type PolicyRuleInput = { deadlineDaysBefore: string; refundRate: string };

export type PolicyValidation =
  | { ok: true; rules: PolicyRule[] }
  | { ok: false; message: string; rowErrors: (string | undefined)[] };

const wholeNumber = /^\d+$/;

function toWholeNumber(value: string, max: number): number | null {
  const trimmed = value.trim();
  if (!wholeNumber.test(trimmed)) return null;
  const number = Number(trimmed);
  return Number.isSafeInteger(number) && number <= max ? number : null;
}

/** 기한이 먼 구간부터 (백엔드 응답과 같은 순서) */
export function sortRules(rules: PolicyRule[]): PolicyRule[] {
  return [...rules].sort((a, b) => b.deadlineDaysBefore - a.deadlineDaysBefore);
}

/** "이용 3일 전까지 취소하면 80% 환불" */
export function describeRule(rule: PolicyRule): string {
  const deadline =
    rule.deadlineDaysBefore === 0 ? "이용 당일까지" : `이용 ${rule.deadlineDaysBefore}일 전까지`;
  return `${deadline} 취소하면 ${rule.refundRate}% 환불`;
}

export function validatePolicyRules(inputs: PolicyRuleInput[]): PolicyValidation {
  if (inputs.length === 0) {
    return { ok: false, message: "구간을 하나 이상 입력해 주세요.", rowErrors: [] };
  }
  if (inputs.length > POLICY_LIMITS.rulesMax) {
    return {
      ok: false,
      message: `구간은 최대 ${POLICY_LIMITS.rulesMax}개까지 입력할 수 있어요.`,
      rowErrors: [],
    };
  }

  const rowErrors: (string | undefined)[] = [];
  const rules: PolicyRule[] = [];
  const seenDays = new Set<number>();

  inputs.forEach((input, index) => {
    if (!input.deadlineDaysBefore.trim() || !input.refundRate.trim()) {
      rowErrors[index] = "기한과 환불 비율을 모두 입력해 주세요.";
      return;
    }

    const deadlineDaysBefore = toWholeNumber(
      input.deadlineDaysBefore,
      POLICY_LIMITS.deadlineDaysMax,
    );
    if (deadlineDaysBefore === null) {
      rowErrors[index] = "기한은 0 이상의 정수로 입력해 주세요.";
      return;
    }

    const refundRate = toWholeNumber(input.refundRate, POLICY_LIMITS.refundRateMax);
    if (refundRate === null) {
      rowErrors[index] = "환불 비율은 0~100 사이의 정수로 입력해 주세요.";
      return;
    }

    if (seenDays.has(deadlineDaysBefore)) {
      rowErrors[index] = "같은 기한이 이미 있어요.";
      return;
    }

    seenDays.add(deadlineDaysBefore);
    rules.push({ deadlineDaysBefore, refundRate });
  });

  if (rowErrors.some(Boolean)) {
    return { ok: false, message: "입력한 내용을 다시 확인해 주세요.", rowErrors };
  }

  return { ok: true, rules: sortRules(rules) };
}
