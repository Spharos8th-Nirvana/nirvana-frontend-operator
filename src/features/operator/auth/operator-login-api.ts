import "server-only";

import {
  ApiError,
  BackendConfigurationError,
  serverApiRequest,
} from "@/services/api/server-api-client";

type LoginPayload = {
  success?: unknown;
  data?: {
    accountType?: unknown;
    accountUuid?: unknown;
    status?: unknown;
    accessToken?: unknown;
    refreshToken?: unknown;
    expiresIn?: unknown;
  };
} | null;

function postAuth<T>(path: string, values: Record<string, string>) {
  return serverApiRequest<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

export async function authenticateOperator(email: string, password: string) {
  try {
    const body = await postAuth<LoginPayload>("/api/v1/auth/operators/login", { email, password });
    const data = body?.data;
    if (
      body?.success !== true ||
      data?.accountType !== "OPERATOR" ||
      data.status !== "ACTIVE" ||
      typeof data.accountUuid !== "string" ||
      typeof data.accessToken !== "string" ||
      !data.accessToken ||
      typeof data.refreshToken !== "string" ||
      !data.refreshToken ||
      typeof data.expiresIn !== "number"
    ) {
      console.warn("[operator-login] invalid-auth-response");
      return { kind: "unavailable" } as const;
    }
    return {
      kind: "authenticated",
      accountId: data.accountUuid,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      expiresIn: data.expiresIn,
    } as const;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 400 || error.status === 401) return { kind: "rejected" } as const;
      if (error.status === 429) return { kind: "locked" } as const;
      if (error.status === 403) {
        if (error.code === "ACCOUNT_PENDING_APPROVAL") return { kind: "pending" } as const;
        if (error.code === "ACCOUNT_SUSPENDED") return { kind: "suspended" } as const;
        return { kind: "forbidden" } as const;
      }
      console.warn("[operator-login] unexpected-auth-status", error.status);
    } else if (error instanceof BackendConfigurationError) {
      console.warn("[operator-login] gateway-configuration-invalid");
    } else {
      console.warn("[operator-login] gateway-request-or-response-failed");
    }
    return { kind: "unavailable" } as const;
  }
}

export async function revokeOperatorSession(refreshToken: string) {
  try {
    await postAuth<void>("/api/v1/auth/logout", { refreshToken });
    return true;
  } catch {
    return false;
  }
}
