/**
 * 회차 등록 입력값 검사 (화면과 서버가 함께 씁니다)
 * 백엔드 POST /api/v1/programs/{programUuid}/schedules 규칙
 * - 입실일 · 퇴실일(YYYY-MM-DD), 시작 · 끝 시각(HH:mm), 정원 1 이상
 * - 회차 박수(퇴실일 − 입실일)는 프로그램 박수와 같아야 함 → 퇴실일은 입실일 + 박수로 계산
 * - 당일 회차는 끝 시각이 시작 시각보다 늦어야 함
 * - 지난 시각 · 운영 기간 밖 · 같은 시작 시각 · 사찰 수용 인원 초과는 서버가 확인
 */

export type ScheduleFormValues = {
  operationStartDate: string;
  startTime: string;
  endTime: string;
  maxCapacity: string;
};

export type ScheduleFormErrors = Partial<Record<keyof ScheduleFormValues, string>>;

export const scheduleFieldNames: (keyof ScheduleFormValues)[] = [
  "operationStartDate",
  "startTime",
  "endTime",
  "maxCapacity",
];

// 백엔드 Integer 상한 (업무 규칙이 아니라 숫자 크기 한계)
const CAPACITY_MAX = 2_147_483_647;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** "2026-12-11" + 1 → "2026-12-12" (시간대 영향 없이 날짜만 계산) */
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function validateScheduleForm(
  values: ScheduleFormValues,
  nights: number,
): ScheduleFormErrors {
  const errors: ScheduleFormErrors = {};

  if (!isValidDate(values.operationStartDate)) {
    errors.operationStartDate = "입실일을 선택해 주세요.";
  }
  if (!TIME_PATTERN.test(values.startTime)) {
    errors.startTime = "시작 시각을 입력해 주세요.";
  }
  if (!TIME_PATTERN.test(values.endTime)) {
    errors.endTime = "끝 시각을 입력해 주세요.";
  } else if (nights === 0 && !errors.startTime && values.endTime <= values.startTime) {
    errors.endTime = "당일 회차는 끝 시각이 시작 시각보다 늦어야 해요.";
  }

  const capacity = values.maxCapacity.trim();
  if (!/^\d+$/.test(capacity) || Number(capacity) < 1 || Number(capacity) > CAPACITY_MAX) {
    errors.maxCapacity = "정원은 1 이상의 숫자로 입력해 주세요.";
  }

  return errors;
}

export function toCreateScheduleBody(values: ScheduleFormValues, nights: number) {
  return {
    operationStartDate: values.operationStartDate,
    operationEndDate: addDays(values.operationStartDate, nights),
    startTime: values.startTime,
    endTime: values.endTime,
    maxCapacity: Number(values.maxCapacity.trim()),
  };
}
