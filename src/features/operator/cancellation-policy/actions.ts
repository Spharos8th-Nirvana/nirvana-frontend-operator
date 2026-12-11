"use server";

/** 사찰 취소 규정 저장. 세션과 내 사찰을 서버에서 다시 확인한 뒤 program-temple에 요청합니다. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  replaceCancellationPolicy,
  type ReplacePolicyFailure,
} from "@/features/operator/api/operator-cancellation-policy-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import { POLICY_LIMITS, validatePolicyRules, type PolicyRuleInput } from "./policy-form";

export type PolicyFormState = { message: string; rowErrors?: (string | undefined)[] };

const failureMessages: Record<ReplacePolicyFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "duplicate-deadline": "같은 기한이 두 번 들어갔어요. 기한을 다시 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "취소 규정은 사찰 대표 운영자만 바꿀 수 있어요.",
  unavailable: "지금은 저장할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

const text = (value: FormDataEntryValue | undefined) => (typeof value === "string" ? value : "");

export async function saveCancellationPolicy(
  _previous: PolicyFormState,
  formData: FormData,
): Promise<PolicyFormState> {
  const days = formData.getAll("deadlineDaysBefore");
  const rates = formData.getAll("refundRate");

  if (days.length !== rates.length || days.length > POLICY_LIMITS.rulesMax) {
    return { message: "입력한 내용을 다시 확인해 주세요." };
  }

  const inputs: PolicyRuleInput[] = days.map((day, index) => ({
    deadlineDaysBefore: text(day),
    refundRate: text(rates[index]),
  }));

  const validation = validatePolicyRules(inputs);
  if (!validation.ok) {
    return { message: validation.message, rowErrors: validation.rowErrors };
  }

  const session = await getOperatorSession();
  if (!session) return { message: failureMessages.unauthorized };

  // 사찰 UUID 는 화면에서 받지 않고, 로그인한 운영자의 사찰을 서버에서 다시 찾습니다
  const templeResult = await getMyTemple(session);
  if (templeResult.kind !== "ok") {
    return { message: "사찰 정보를 확인하지 못했어요. 새로고침 후 다시 시도해 주세요." };
  }

  const result = await replaceCancellationPolicy(
    session,
    templeResult.temple.templeUuid,
    validation.rules,
  );
  if (result.kind !== "ok") return { message: failureMessages[result.kind] };

  revalidatePath("/temple");
  redirect("/temple?policySaved=1");
}
