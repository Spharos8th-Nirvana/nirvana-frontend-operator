"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createProgram, type CreateProgramFailure } from "@/features/operator/api/operator-program-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { getOperatorSession } from "@/features/operator/auth/session";
import {
  programFieldNames,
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
  "cancellation-policy-required": "사찰 취소 규정을 먼저 등록해 주세요.",
  "temple-unavailable": "사찰 정보를 확인할 수 없어요. 새로고침 후 다시 시도해 주세요.",
  "invalid-period": "프로그램 시작일과 종료일을 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "프로그램을 등록할 권한이 없어요.",
  unavailable: "지금은 등록할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

export async function registerProgram(
  _previous: ProgramFormState,
  formData: FormData,
): Promise<ProgramFormState> {
  const values = Object.fromEntries(
    programFieldNames.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  ) as ProgramFormValues;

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

  const result = await createProgram(
    session,
    values,
    templeResult.temple.templeUuid,
  );

  if (result.kind !== "ok") {
    return { message: failureMessages[result.kind] };
  }

  revalidatePath("/programs");
  redirect("/programs?registered=1");
}