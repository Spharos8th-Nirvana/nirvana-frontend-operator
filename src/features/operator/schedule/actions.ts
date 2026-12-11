"use server";

/** 회차 등록(1개 · 반복). 세션과 프로그램(박수)을 서버에서 다시 확인한 뒤 program-temple에 요청합니다. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  changeScheduleStatus,
  createRecurringSchedules,
  createSchedule,
  deleteSchedule,
  getMyProgram,
  updateSchedule,
  type CreateScheduleFailure,
} from "@/features/operator/api/operator-schedule-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import {
  scheduleFieldNames,
  validateRepeat,
  validateScheduleForm,
  type RepeatValues,
  type ScheduleFormErrors,
  type ScheduleFormValues,
} from "./schedule-form";

export type ScheduleFormState = { message: string; errors?: ScheduleFormErrors };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureMessages: Record<CreateScheduleFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "invalid-period": "끝 날짜 · 시각이 시작보다 빠를 수 없어요.",
  "in-past": "이미 지난 시각으로는 회차를 열 수 없어요.",
  "out-of-program-period": "입실일이 프로그램 운영 기간을 벗어나요.",
  "nights-mismatch": "회차 박수가 프로그램 박수와 달라요. 새로고침 후 다시 시도해 주세요.",
  duplicated: "같은 날 같은 시작 시각의 회차가 이미 있어요.",
  "capacity-not-set": "사찰 설정에 동시 수용 인원이 없어 회차를 열 수 없어요.",
  "capacity-exceeded": "같은 시간대 회차 정원의 합이 사찰 동시 수용 인원을 넘어요.",
  "too-many": "한 번에 100회차까지 만들 수 있어요. 종료일을 앞당겨 주세요.",
  "has-bookings": "예약이 있는 회차는 날짜를 바꾸거나 정원을 줄일 수 없어요.",
  "booking-history": "예약 이력이 있는 회차는 지울 수 없어요. 대신 판매를 중지해 주세요.",
  "delete-period-passed":
    "판매를 시작한 지 7일이 지난 회차는 지울 수 없어요. 대신 판매를 중지해 주세요.",
  "not-found": "프로그램을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "회차는 사찰 대표 운영자만 등록할 수 있어요.",
  unavailable: "지금은 등록할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

const fieldByFailure: Partial<Record<CreateScheduleFailure, keyof ScheduleFormErrors>> = {
  "in-past": "operationStartDate",
  "out-of-program-period": "operationStartDate",
  duplicated: "startTime",
  "invalid-period": "endTime",
  "capacity-exceeded": "maxCapacity",
  "too-many": "repeatUntil",
  "has-bookings": "operationStartDate",
};

// 반복 등록에서는 기간 밖 날짜가 하나라도 있으면 전부 거절되므로 종료일 칸에 알려 줍니다
const repeatFieldByFailure: Partial<Record<CreateScheduleFailure, keyof ScheduleFormErrors>> = {
  "out-of-program-period": "repeatUntil",
};

const repeatOutOfPeriodMessage =
  "반복 기간 중 프로그램 운영 기간을 벗어나는 날이 있어요. 종료일을 운영 종료일 안으로 바꿔 주세요.";

export async function registerSchedule(
  _previous: ScheduleFormState,
  formData: FormData,
): Promise<ScheduleFormState> {
  const programUuid = formData.get("programUuid");
  if (typeof programUuid !== "string" || !UUID_PATTERN.test(programUuid)) {
    return { message: failureMessages["not-found"] };
  }

  const values = Object.fromEntries(
    scheduleFieldNames.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  ) as ScheduleFormValues;

  const repeating = formData.get("repeat") === "on";
  const repeatUntil = formData.get("repeatUntil");
  const repeat: RepeatValues = {
    daysOfWeek: formData.getAll("daysOfWeek").filter((day) => typeof day === "string"),
    repeatUntil: typeof repeatUntil === "string" ? repeatUntil : "",
  };

  const session = await getOperatorSession();
  if (!session) return { message: failureMessages.unauthorized };

  // 박수는 화면에서 받지 않고 서버에서 프로그램을 다시 읽어 씁니다
  const programResult = await getMyProgram(session, programUuid);
  if (programResult.kind !== "ok") {
    return {
      message:
        programResult.kind === "unavailable"
          ? failureMessages.unavailable
          : failureMessages[programResult.kind],
    };
  }
  const { nights } = programResult.program;

  const errors = {
    ...validateScheduleForm(values, nights),
    ...(repeating ? validateRepeat(values.operationStartDate, repeat) : {}),
  };
  if (Object.values(errors).some(Boolean)) {
    return { message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  let query: string;
  if (repeating) {
    const result = await createRecurringSchedules(session, programUuid, values, repeat, nights);
    if (result.kind !== "ok") {
      const field = repeatFieldByFailure[result.kind] ?? fieldByFailure[result.kind];
      const message =
        result.kind === "out-of-program-period"
          ? repeatOutOfPeriodMessage
          : failureMessages[result.kind];
      return field ? { message, errors: { [field]: message } } : { message };
    }
    query =
      result.createdCount === null
        ? "scheduleCreated=1"
        : `scheduleCreated=${result.createdCount}&skipped=${result.skippedCount ?? 0}`;
  } else {
    const result = await createSchedule(session, programUuid, values, nights);
    if (result.kind !== "ok") {
      const field = fieldByFailure[result.kind];
      const message = failureMessages[result.kind];
      return field ? { message, errors: { [field]: message } } : { message };
    }
    query = "scheduleCreated=1";
  }

  revalidatePath(`/programs/${programUuid}`);
  redirect(`/programs/${programUuid}?${query}`);
}

export type ScheduleItemResult =
  { ok: true } | { ok: false; message: string; errors?: ScheduleFormErrors };

/** 회차 수정 · 상태 변경 · 삭제가 같이 쓰는 확인: UUID 형식, 세션, 내 프로그램 */
async function loadForSchedule(programUuid: unknown, scheduleUuid: unknown) {
  if (
    typeof programUuid !== "string" ||
    !UUID_PATTERN.test(programUuid) ||
    typeof scheduleUuid !== "string" ||
    !UUID_PATTERN.test(scheduleUuid)
  ) {
    return { ok: false as const, message: failureMessages["not-found"] };
  }
  const session = await getOperatorSession();
  if (!session) return { ok: false as const, message: failureMessages.unauthorized };

  const programResult = await getMyProgram(session, programUuid);
  if (programResult.kind !== "ok") {
    return {
      ok: false as const,
      message:
        programResult.kind === "unavailable"
          ? failureMessages.unavailable
          : failureMessages[programResult.kind],
    };
  }
  return {
    ok: true as const,
    session,
    programUuid,
    scheduleUuid,
    nights: programResult.program.nights,
  };
}

function toItemFailure(kind: CreateScheduleFailure): ScheduleItemResult {
  const field = fieldByFailure[kind];
  const message = failureMessages[kind];
  return field ? { ok: false, message, errors: { [field]: message } } : { ok: false, message };
}

/** 회차 수정 (입실일 · 시각 · 정원). 퇴실일은 입실일 + 프로그램 박수로 다시 계산합니다 */
export async function editSchedule(
  programUuid: string,
  scheduleUuid: string,
  input: ScheduleFormValues,
): Promise<ScheduleItemResult> {
  const loaded = await loadForSchedule(programUuid, scheduleUuid);
  if (!loaded.ok) return loaded;

  const values = Object.fromEntries(
    scheduleFieldNames.map((name) => {
      const value = input?.[name];
      return [name, typeof value === "string" ? value : ""];
    }),
  ) as ScheduleFormValues;

  const errors = validateScheduleForm(values, loaded.nights);
  if (Object.values(errors).some(Boolean)) {
    return { ok: false, message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  const result = await updateSchedule(
    loaded.session,
    loaded.programUuid,
    loaded.scheduleUuid,
    values,
    loaded.nights,
  );
  if (result.kind !== "ok") return toItemFailure(result.kind);

  revalidatePath(`/programs/${loaded.programUuid}`);
  return { ok: true };
}

/** 회차 판매 중 ↔ 판매 중지 */
export async function setScheduleStatus(
  programUuid: string,
  scheduleUuid: string,
  status: "ACTIVE" | "SUSPENDED",
): Promise<ScheduleItemResult> {
  if (status !== "ACTIVE" && status !== "SUSPENDED") {
    return { ok: false, message: failureMessages.invalid };
  }
  const loaded = await loadForSchedule(programUuid, scheduleUuid);
  if (!loaded.ok) return loaded;

  const result = await changeScheduleStatus(
    loaded.session,
    loaded.programUuid,
    loaded.scheduleUuid,
    status,
  );
  if (result.kind !== "ok") return toItemFailure(result.kind);

  revalidatePath(`/programs/${loaded.programUuid}`);
  return { ok: true };
}

/** 회차 삭제 */
export async function removeSchedule(
  programUuid: string,
  scheduleUuid: string,
): Promise<ScheduleItemResult> {
  const loaded = await loadForSchedule(programUuid, scheduleUuid);
  if (!loaded.ok) return loaded;

  const result = await deleteSchedule(loaded.session, loaded.programUuid, loaded.scheduleUuid);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath(`/programs/${loaded.programUuid}`);
  return { ok: true };
}
