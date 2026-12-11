"use server";

/** 사찰 등록. 로그인 세션을 서버에서 다시 확인한 뒤 program-temple에 요청합니다. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  createTemple,
  type CreateTempleFailure,
} from "@/features/operator/api/operator-temple-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import {
  templeFieldNames,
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

export async function registerTemple(
  _previous: TempleFormState,
  formData: FormData,
): Promise<TempleFormState> {
  const values = Object.fromEntries(
    templeFieldNames.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  ) as TempleFormValues;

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
