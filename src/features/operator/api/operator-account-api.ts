import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";

type OperatorAccount = {
  name: string;
  email: string;
  status: string;
};

type OperatorAccountResult =
  | { kind: "ok"; account: OperatorAccount }
  | { kind: "unauthorized" | "forbidden" | "unavailable" };

type AccountPayload = {
  success?: unknown;
  data?: { operatorUuid?: unknown; name?: unknown; email?: unknown; status?: unknown };
} | null;

export async function getOperatorAccount(
  session: { accountId: string; accessToken: string },
): Promise<OperatorAccountResult> {
  try {
    const response = await serverApiRequest<AccountPayload>("/api/v1/auth/operators/me", {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const data = response?.data;
    if (
      response?.success !== true ||
      data?.operatorUuid !== session.accountId ||
      typeof data.name !== "string" ||
      typeof data.email !== "string" ||
      typeof data.status !== "string"
    ) {
      return { kind: "unavailable" };
    }
    return { kind: "ok", account: { name: data.name, email: data.email, status: data.status } };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return { kind: "unauthorized" };
    if (error instanceof ApiError && error.status === 403) return { kind: "forbidden" };
    return { kind: "unavailable" };
  }
}
