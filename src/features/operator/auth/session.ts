import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  OPERATOR_SESSION_COOKIE,
  createOperatorSessionToken,
  verifyOperatorSessionToken,
} from "./session-token";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

export async function getOperatorSession() {
  return verifyOperatorSessionToken((await cookies()).get(OPERATOR_SESSION_COOKIE)?.value);
}

export async function requireOperatorSession() {
  const session = await getOperatorSession();
  if (!session) redirect("/login");
  return session;
}

export async function setOperatorSession(
  accountId: string,
  expiresIn: number,
  refreshToken: string,
  accessToken: string,
) {
  const session = createOperatorSessionToken(accountId, expiresIn, refreshToken, accessToken);
  if (!session) return false;
  (await cookies()).set(OPERATOR_SESSION_COOKIE, session.cookie, {
    ...cookieOptions,
    maxAge: expiresIn,
  });
  return true;
}

export async function clearOperatorSession() {
  (await cookies()).set(OPERATOR_SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
