"use server";

/** 내 프로필의 이름·비밀번호 변경. 로그인 세션을 서버에서 다시 확인한 뒤 Auth에 요청합니다. */
import { revalidatePath } from "next/cache";

import {
  changeOperatorName,
  changeOperatorPassword,
  type ProfileApiFailure,
} from "@/features/operator/api/operator-profile-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import {
  validateOperatorName,
  validatePasswordChange,
  type PasswordChangeErrors,
} from "./validate-profile";

export type NameFormState = {
  status: "idle" | "success" | "error";
  message: string;
  name?: string;
};

export type PasswordFormState = {
  status: "idle" | "success" | "error";
  message: string;
  errors?: PasswordChangeErrors;
};

const failureMessages: Record<ProfileApiFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "wrong-password": "지금 비밀번호가 맞지 않아요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 계정으로는 바꿀 수 없어요.",
  unavailable: "지금은 저장할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function updateOperatorName(
  _previous: NameFormState,
  formData: FormData,
): Promise<NameFormState> {
  const name = text(formData, "name").trim();
  const nameError = validateOperatorName(name);
  if (nameError) return { status: "error", message: nameError };

  const session = await getOperatorSession();
  if (!session) return { status: "error", message: failureMessages.unauthorized };

  const result = await changeOperatorName(session, name);
  if (result.kind !== "ok") return { status: "error", message: failureMessages[result.kind] };

  revalidatePath("/", "layout");
  return { status: "success", message: "이름을 저장했어요.", name: result.name };
}

export async function updateOperatorPassword(
  _previous: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const values = {
    currentPassword: text(formData, "currentPassword"),
    newPassword: text(formData, "newPassword"),
    newPasswordConfirmation: text(formData, "newPasswordConfirmation"),
  };
  const errors = validatePasswordChange(values);
  if (Object.keys(errors).length > 0) {
    return { status: "error", message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  const session = await getOperatorSession();
  if (!session) return { status: "error", message: failureMessages.unauthorized };

  const result = await changeOperatorPassword(session, values);
  if (result.kind === "wrong-password") {
    return {
      status: "error",
      message: failureMessages["wrong-password"],
      errors: { currentPassword: failureMessages["wrong-password"] },
    };
  }
  if (result.kind !== "ok") return { status: "error", message: failureMessages[result.kind] };

  return {
    status: "success",
    message: "비밀번호를 바꿨어요. 다른 기기에서는 다시 로그인해야 해요.",
  };
}
