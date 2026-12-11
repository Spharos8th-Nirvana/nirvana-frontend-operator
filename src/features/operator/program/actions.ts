"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  createProgram,
  getMyProgramForEdit,
  updateProgram,
  type CreateProgramFailure,
  type UpdateProgramFailure,
} from "@/features/operator/api/operator-program-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { getOperatorSession } from "@/features/operator/auth/session";
import {
  programFieldNames,
  toUpdateProgramBody,
  validateProgramEdit,
  validateProgramForm,
  type ProgramFormErrors,
  type ProgramFormValues,
} from "./program-form";

export type ProgramFormState = {
  message: string;
  errors?: ProgramFormErrors;
};

const failureMessages: Record<CreateProgramFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "cancellation-policy-required": "사찰 설정에서 취소·환불 규정을 먼저 저장해 주세요.",
  "temple-unavailable": "사찰 정보를 확인할 수 없어요. 새로고침 후 다시 시도해 주세요.",
  "invalid-period": "프로그램 시작일과 종료일을 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "프로그램을 등록할 권한이 없어요.",
  unavailable: "지금은 등록할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const updateFailureMessages: Record<UpdateProgramFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "invalid-period": "프로그램 시작일과 종료일을 확인해 주세요.",
  "timetable-conflict": "등록된 일정표에 있는 날보다 숙박 일수를 줄일 수 없어요.",
  "category-locked":
    "열려 있는 회차가 있어 프로그램 유형을 바꿀 수 없어요. 회차를 정리한 뒤 바꿔 주세요.",
  "not-found": "프로그램을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 프로그램을 수정할 권한이 없어요.",
  unavailable: "지금은 수정할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

function readValues(formData: FormData) {
  return Object.fromEntries(
    programFieldNames.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  ) as ProgramFormValues;
}

export async function editProgram(
  programUuid: string,
  _previous: ProgramFormState,
  formData: FormData,
): Promise<ProgramFormState> {
  if (!UUID_PATTERN.test(programUuid)) {
    return { message: updateFailureMessages["not-found"] };
  }

  const session = await getOperatorSession();
  if (!session) return { message: updateFailureMessages.unauthorized };

  // 화면이 가진 값 대신 서버의 지금 값과 비교합니다
  const currentResult = await getMyProgramForEdit(session, programUuid);
  if (currentResult.kind !== "ok") {
    return { message: updateFailureMessages[currentResult.kind] };
  }

  const values = readValues(formData);
  const errors = validateProgramEdit(values, currentResult.values);
  if (Object.values(errors).some(Boolean)) {
    return { message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  const body = toUpdateProgramBody(values, currentResult.values);
  if (Object.keys(body).length === 0) {
    return { message: "바뀐 내용이 없어요." };
  }

  const result = await updateProgram(session, programUuid, body);
  if (result.kind !== "ok") {
    return { message: updateFailureMessages[result.kind] };
  }

  revalidatePath("/programs");
  revalidatePath(`/programs/${programUuid}`);
  redirect(`/programs/${programUuid}?updated=1`);
}

export async function registerProgram(
  _previous: ProgramFormState,
  formData: FormData,
): Promise<ProgramFormState> {
  const values = readValues(formData);
  const errors = validateProgramForm(values);

  if (Object.values(errors).some(Boolean)) {
    return { message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  const session = await getOperatorSession();

  if (!session) {
    return { message: failureMessages.unauthorized };
  }

  const templeResult = await getMyTemple(session);

  if (templeResult.kind !== "ok") {
    return {
      message: "사찰 정보를 확인하지 못했어요. 사찰을 먼저 등록해 주세요.",
    };
  }

  const result = await createProgram(session, values, templeResult.temple.templeUuid);

  if (result.kind !== "ok") {
    return { message: failureMessages[result.kind] };
  }

  revalidatePath("/programs");
  redirect("/programs?registered=1");
}
