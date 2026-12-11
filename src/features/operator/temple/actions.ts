"use server";

/** 사찰 등록 · 수정. 로그인 세션을 서버에서 다시 확인한 뒤 program-temple에 요청합니다. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  createTemple,
  getMyTemple,
  updateTemple,
  type CreateTempleFailure,
  type UpdateTempleFailure,
} from "@/features/operator/api/operator-temple-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import {
  templeFieldNames,
  toTempleFormValues,
  toUpdateTempleBody,
  validateTempleEdit,
  validateTempleForm,
  type TempleFormErrors,
  type TempleFormValues,
} from "./temple-form";

export type TempleFormState = { message: string; errors?: TempleFormErrors };

const failureMessages: Record<CreateTempleFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "invalid-region": "선택한 지역을 사용할 수 없어요. 지역을 다시 선택해 주세요.",
  "not-approved": "사업자 승인이 끝난 뒤에 사찰을 등록할 수 있어요.",
  "already-registered": "이미 등록된 사찰이 있어요. 새로고침해서 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  unavailable: "지금은 등록할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

const updateFailureMessages: Record<UpdateTempleFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "invalid-region": "선택한 지역을 사용할 수 없어요. 지역을 다시 선택해 주세요.",
  "not-found": "사찰 정보를 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "사찰 정보를 수정할 권한이 없어요.",
  unavailable: "지금은 수정할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

function readValues(formData: FormData) {
  return Object.fromEntries(
    templeFieldNames.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  ) as TempleFormValues;
}

export async function editTemple(
  _previous: TempleFormState,
  formData: FormData,
): Promise<TempleFormState> {
  const session = await getOperatorSession();
  if (!session) return { message: updateFailureMessages.unauthorized };

  // 화면이 가진 값 대신 서버의 지금 값(내 사찰)과 비교합니다. 사찰 번호도 서버에서 받습니다
  const templeResult = await getMyTemple(session);
  if (templeResult.kind !== "ok") {
    return {
      message:
        templeResult.kind === "not-registered"
          ? updateFailureMessages["not-found"]
          : updateFailureMessages[templeResult.kind],
    };
  }

  const current = toTempleFormValues(templeResult.temple);
  const values = readValues(formData);
  const errors = validateTempleEdit(values, current);
  if (Object.keys(errors).length > 0) {
    return { message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  const body = toUpdateTempleBody(values, current);
  if (Object.keys(body).length === 0) return { message: "바뀐 내용이 없어요." };

  const result = await updateTemple(session, templeResult.temple.templeUuid, body);
  if (result.kind === "invalid-region") {
    return {
      message: updateFailureMessages["invalid-region"],
      errors: { region: updateFailureMessages["invalid-region"] },
    };
  }
  if (result.kind !== "ok") return { message: updateFailureMessages[result.kind] };

  revalidatePath("/", "layout");
  redirect("/temple?updated=1");
}

export async function registerTemple(
  _previous: TempleFormState,
  formData: FormData,
): Promise<TempleFormState> {
  const values = readValues(formData);

  const errors = validateTempleForm(values);
  if (Object.keys(errors).length > 0) {
    return { message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  const session = await getOperatorSession();
  if (!session) return { message: failureMessages.unauthorized };

  const result = await createTemple(session, values);
  if (result.kind === "invalid-region") {
    return {
      message: failureMessages["invalid-region"],
      errors: { region: failureMessages["invalid-region"] },
    };
  }
  if (result.kind !== "ok") return { message: failureMessages[result.kind] };

  revalidatePath("/", "layout");
  redirect("/temple?registered=1");
}
