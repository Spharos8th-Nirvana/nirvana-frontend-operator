/**
 * 회차 등록 입력값 검사 (화면과 서버가 함께 씁니다)
 * 백엔드 POST /api/v1/programs/{programUuid}/schedules(/recurring) 규칙
 * - 입실일 · 퇴실일(YYYY-MM-DD), 시작 · 끝 시각(HH:mm), 정원 1 이상
 * - 회차 박수(퇴실일 − 입실일)는 프로그램 박수와 같아야 함 → 퇴실일은 입실일 + 박수로 계산
 * - 당일 회차는 끝 시각이 시작 시각보다 늦어야 함
 * - 반복: 요일 1개 이상, 반복 종료일 ≥ 첫 입실일, 한 번에 최대 100회차
 * - 지난 시각 · 운영 기간 밖 · 같은 시작 시각 · 사찰 수용 인원 초과는 서버가 확인
 */

export type ScheduleFormValues = {
  operationStartDate: string;
  startTime: string;
  endTime: string;
  maxCapacity: string;
};

export type RepeatValues = {
  daysOfWeek: string[];
  repeatUntil: string;
};

export type ScheduleFormErrors = Partial<
  Record<keyof ScheduleFormValues | keyof RepeatValues, string>
>;

export const scheduleFieldNames: (keyof ScheduleFormValues)[] = [
  "operationStartDate",
  "startTime",
  "endTime",
  "maxCapacity",
];

/** Java DayOfWeek 이름. 화면은 월요일부터 보여 줍니다 */
export const weekdays = [
  { value: "MONDAY", label: "월" },
  { value: "TUESDAY", label: "화" },
  { value: "WEDNESDAY", label: "수" },
  { value: "THURSDAY", label: "목" },
  { value: "FRIDAY", label: "금" },
  { value: "SATURDAY", label: "토" },
  { value: "SUNDAY", label: "일" },
] as const;

// Date.getUTCDay() 순서 (0 = 일요일)
const dayByIndex = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export const RECURRING_MAX = 100;

// 백엔드 Integer 상한 (업무 규칙이 아니라 숫자 크기 한계)
const CAPACITY_MAX = 2_147_483_647;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDate(value: string) {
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

/** 반복으로 만들어질 입실일 목록 (첫 입실일 포함, 고른 요일만). 백엔드 startDates()와 같은 계산 */
export function repeatStartDates(start: string, until: string, days: string[]): string[] {
  if (!isValidDate(start) || !isValidDate(until) || until < start) return [];
  const selected = new Set(days);
  const dates: string[] = [];
  // 상한을 넘었는지만 알면 되므로 101개에서 멈춥니다
  for (let date = start; date <= until && dates.length <= RECURRING_MAX; date = addDays(date, 1)) {
    if (selected.has(dayByIndex[new Date(`${date}T00:00:00Z`).getUTCDay()])) dates.push(date);
  }
  return dates;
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

export function validateRepeat(start: string, repeat: RepeatValues): ScheduleFormErrors {
  const errors: ScheduleFormErrors = {};
  const knownDays = new Set<string>(weekdays.map((day) => day.value));

  if (repeat.daysOfWeek.length === 0 || repeat.daysOfWeek.some((day) => !knownDays.has(day))) {
    errors.daysOfWeek = "반복할 요일을 1개 이상 골라 주세요.";
  }
  if (!isValidDate(repeat.repeatUntil)) {
    errors.repeatUntil = "반복 종료일을 선택해 주세요.";
  } else if (isValidDate(start) && repeat.repeatUntil < start) {
    errors.repeatUntil = "반복 종료일은 첫 입실일보다 빠를 수 없어요.";
  }

  if (!errors.daysOfWeek && !errors.repeatUntil && isValidDate(start)) {
    const count = repeatStartDates(start, repeat.repeatUntil, repeat.daysOfWeek).length;
    if (count === 0) {
      errors.daysOfWeek = "기간 안에 고른 요일이 없어요. 요일이나 종료일을 바꿔 주세요.";
    } else if (count > RECURRING_MAX) {
      errors.repeatUntil = `한 번에 ${RECURRING_MAX}회차까지 만들 수 있어요. 종료일을 앞당겨 주세요.`;
    }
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

export function toRecurringScheduleBody(
  values: ScheduleFormValues,
  repeat: RepeatValues,
  nights: number,
) {
  return {
    ...toCreateScheduleBody(values, nights),
    daysOfWeek: [...new Set(repeat.daysOfWeek)],
    repeatUntil: repeat.repeatUntil,
  };
}
