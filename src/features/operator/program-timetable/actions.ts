"use server";

/**
 * 프로그램 일정표 저장 (통째 교체)
 * 박수는 화면 값 대신 서버에서 프로그램을 다시 조회해 확인합니다.
 */
import { revalidatePath } from "next/cache";
import { RedirectType, redirect } from "next/navigation";

import {
  replaceProgramTimetables,
  type ReplaceTimetableFailure,
} from "@/features/operator/api/operator-program-timetable-api";
import { getMyProgram } from "@/features/operator/api/operator-schedule-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import {
  TIMETABLE_MAX_ROWS,
  toRowValues,
  toTimetableRequestItems,
  validateTimetable,
  type TimetableRowErrors,
  type TimetableRowValues,
} from "./timetable-rules";

export type TimetableFormState = { message: string; rowErrors?: TimetableRowErrors[] };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureMessages: Record<ReplaceTimetableFailure, string> = {
  "invalid-timetable":
    "일정표가 올바르지 않아요. 일차 · 시각을 확인해 주세요. (최대 30줄, 끝 시각은 시작보다 늦게)",
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "not-found": "프로그램을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 프로그램의 일정표를 바꿀 권한이 없어요.",
  unavailable: "지금은 저장할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

/** 화면이 보낸 JSON 글자를 줄 목록으로 읽습니다. 모양이 다르면 null */
function readRows(formData: FormData): TimetableRowValues[] | null {
  const raw = formData.get("timetable");
  if (typeof raw !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const rows = parsed.map(toRowValues);
    return rows.some((row) => row === null) ? null : (rows as TimetableRowValues[]);
  } catch {
    return null;
  }
}

export async function saveProgramTimetable(
  programUuid: string,
  _previous: TimetableFormState,
  formData: FormData,
): Promise<TimetableFormState> {
  if (!UUID_PATTERN.test(programUuid)) {
    return { message: failureMessages["not-found"] };
  }

  const rows = readRows(formData);
  if (!rows) return { message: failureMessages.invalid };
  if (rows.length > TIMETABLE_MAX_ROWS) {
    return { message: `일정표는 ${TIMETABLE_MAX_ROWS}줄까지 만들 수 있어요.` };
  }

  const session = await getOperatorSession();
  if (!session) return { message: failureMessages.unauthorized };

  // 박수(마지막 일차)는 서버의 지금 값으로 확인합니다
  const programResult = await getMyProgram(session, programUuid);
  if (programResult.kind !== "ok") {
    return { message: failureMessages[programResult.kind] };
  }

  const rowErrors = validateTimetable(rows, programResult.program.nights);
  if (rowErrors) {
    return { message: "입력한 내용을 다시 확인해 주세요.", rowErrors };
  }

  const result = await replaceProgramTimetables(
    session,
    programUuid,
    toTimetableRequestItems(rows),
  );
  if (result.kind !== "ok") {
    return { message: failureMessages[result.kind] };
  }

  revalidatePath(`/programs/${programUuid}`);
  // 수정 화면 기록을 상세로 바꿔치기: 뒤로 가기로 저장 전 화면이 다시 나오지 않게
  redirect(`/programs/${programUuid}?timetableSaved=1`, RedirectType.replace);
}
