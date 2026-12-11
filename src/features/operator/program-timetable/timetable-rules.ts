/**
 * 프로그램 일정표 규칙 (화면과 서버가 함께 씁니다)
 * - program-temple: 일차는 1 ~ 박수+1, 시작 시각 < 끝 시각(자정 넘김 없음), 최대 30줄
 * - 제목 1 ~ 100자(필수), 설명 500자 이하(선택). 시각은 한국 시각 "HH:mm"
 */
export const TIMETABLE_MAX_ROWS = 30;
export const TIMETABLE_TITLE_MAX = 100;
export const TIMETABLE_DESCRIPTION_MAX = 500;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 화면에서 다루는 한 줄 (모두 글자) */
export type TimetableRowValues = {
  dayNo: string;
  startTime: string;
  endTime: string;
  title: string;
  description: string;
};

export type TimetableRowErrors = Partial<Record<keyof TimetableRowValues, string>>;

/** 서버로 보내는 한 줄 */
export type TimetableRequestItem = {
  dayNo: number;
  startTime: string;
  endTime: string;
  title: string;
  description: string | null;
};

const rowKeys: (keyof TimetableRowValues)[] = [
  "dayNo",
  "startTime",
  "endTime",
  "title",
  "description",
];

/** 마지막 일차: 당일(0박)은 1일차, 1박 2일은 2일차 */
export const lastDayNo = (nights: number) => nights + 1;

/** 화면이 보낸 값을 한 줄 모양으로 읽습니다. 모양이 다르면 null */
export function toRowValues(value: unknown): TimetableRowValues | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (rowKeys.some((key) => typeof row[key] !== "string")) return null;
  return Object.fromEntries(rowKeys.map((key) => [key, row[key]])) as TimetableRowValues;
}

export function validateTimetableRow(row: TimetableRowValues, nights: number): TimetableRowErrors {
  const errors: TimetableRowErrors = {};
  const dayNo = Number(row.dayNo);

  if (!/^\d+$/.test(row.dayNo) || dayNo < 1 || dayNo > lastDayNo(nights)) {
    errors.dayNo = `1일차부터 ${lastDayNo(nights)}일차 중에서 골라 주세요.`;
  }
  if (!TIME_PATTERN.test(row.startTime)) {
    errors.startTime = "시작 시각을 입력해 주세요.";
  }
  if (!TIME_PATTERN.test(row.endTime)) {
    errors.endTime = "끝 시각을 입력해 주세요.";
  } else if (TIME_PATTERN.test(row.startTime) && row.startTime >= row.endTime) {
    errors.endTime = "끝 시각은 시작 시각보다 늦어야 해요. 자정을 넘길 수 없어요.";
  }
  if (!row.title.trim()) {
    errors.title = "활동 이름을 입력해 주세요.";
  } else if (row.title.trim().length > TIMETABLE_TITLE_MAX) {
    errors.title = `활동 이름은 ${TIMETABLE_TITLE_MAX}자까지 쓸 수 있어요.`;
  }
  if (row.description.trim().length > TIMETABLE_DESCRIPTION_MAX) {
    errors.description = `설명은 ${TIMETABLE_DESCRIPTION_MAX}자까지 쓸 수 있어요.`;
  }
  return errors;
}

/** 줄마다 오류를 돌려줍니다. 오류가 하나도 없으면 null */
export function validateTimetable(
  rows: TimetableRowValues[],
  nights: number,
): TimetableRowErrors[] | null {
  const errors = rows.map((row) => validateTimetableRow(row, nights));
  return errors.some((rowErrors) => Object.keys(rowErrors).length > 0) ? errors : null;
}

export function toTimetableRequestItems(rows: TimetableRowValues[]): TimetableRequestItem[] {
  return rows.map((row) => ({
    dayNo: Number(row.dayNo),
    startTime: row.startTime,
    endTime: row.endTime,
    title: row.title.trim(),
    description: row.description.trim() || null,
  }));
}
