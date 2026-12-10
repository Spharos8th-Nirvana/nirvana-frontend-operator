"use server";

import { redirect } from "next/navigation";

import { authenticateOperator, revokeOperatorSession } from "./operator-login-api";
import { clearOperatorSession, getOperatorSession, setOperatorSession } from "./session";
import { isOperatorSessionConfigured } from "./session-token";

const messages = {
  rejected: "이메일 또는 비밀번호를 확인해 주세요.",
  pending: "가입 승인 대기 중입니다. 승인 후 로그인할 수 있어요.",
  suspended: "이용이 제한된 계정입니다.",
  forbidden: "이 계정으로는 운영자 화면에 로그인할 수 없습니다.",
  locked: "로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.",
  unavailable: "지금은 로그인할 수 없습니다. 잠시 후 다시 시도해 주세요.",
};

export async function loginOperator(_previous: string, formData: FormData): Promise<string> {
  const email = formData.get("email");
  const password = formData.get("password");
  if (
    typeof email !== "string" ||
    email.length > 255 ||
    !/^[^\s@]+@[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length > 128 ||
    !password.trim()
  ) {
    return messages.rejected;
  }
  if (!isOperatorSessionConfigured()) {
    console.warn("[operator-login] session-key-unavailable");
    return messages.unavailable;
  }

  const result = await authenticateOperator(email.trim(), password);
  if (result.kind !== "authenticated") return messages[result.kind];
  const saved = await setOperatorSession(
    result.accountId,
    result.expiresIn,
    result.refreshToken,
    result.accessToken,
  );
  if (!saved) {
    console.warn("[operator-login] session-creation-failed");
    await revokeOperatorSession(result.refreshToken);
    return messages.unavailable;
  }

  redirect("/");
}

export async function logoutOperator() {
  const session = await getOperatorSession();
  await clearOperatorSession();
  if (session && !(await revokeOperatorSession(session.refreshToken))) {
    redirect("/login?logout=local");
  }
  redirect("/login");
}
