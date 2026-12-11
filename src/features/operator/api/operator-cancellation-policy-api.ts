import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import { sortRules, type PolicyRule } from "@/features/operator/cancellation-policy/policy-form";

type OperatorSession = { accessToken: string };

export type CancellationPolicy = {
  versionNo: number;
  rules: PolicyRule[];
};

export type CancellationPolicyResult =
  | { kind: "ok"; policy: CancellationPolicy }
  | { kind: "not-registered" | "unauthorized" | "forbidden" | "unavailable" };

export type ReplacePolicyFailure =
  "invalid" | "duplicate-deadline" | "unauthorized" | "forbidden" | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

function policyPath(templeUuid: string) {
  return `/api/v1/temples/${encodeURIComponent(templeUuid)}/cancellation-policy`;
}

function toRule(item: unknown): PolicyRule | null {
  if (!item || typeof item !== "object") return null;
  const { deadlineDaysBefore, refundRate } = item as Record<string, unknown>;
  if (!Number.isInteger(deadlineDaysBefore) || !Number.isInteger(refundRate)) return null;
  return { deadlineDaysBefore: deadlineDaysBefore as number, refundRate: refundRate as number };
}

function toPolicy(data: unknown): CancellationPolicy | null {
  if (!data || typeof data !== "object") return null;
  const { versionNo, rules } = data as Record<string, unknown>;
  if (!Number.isInteger(versionNo) || !Array.isArray(rules)) return null;
  const parsed = rules.map(toRule);
  if (parsed.some((rule) => rule === null)) return null;
  return { versionNo: versionNo as number, rules: sortRules(parsed as PolicyRule[]) };
}

/** 지금 적용 중인 취소 규정: GET. 한 번도 저장하지 않았으면 404 CANCELLATION_POLICY_NOT_FOUND */
export async function getCancellationPolicy(
  session: OperatorSession,
  templeUuid: string,
): Promise<CancellationPolicyResult> {
  try {
    const response = await serverApiRequest<{ success?: unknown; data?: unknown } | null>(
      policyPath(templeUuid),
      requestInit(session),
    );
    const policy = response?.success === true ? toPolicy(response.data) : null;
    return policy ? { kind: "ok", policy } : { kind: "unavailable" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    if (error.status === 404 && error.code === "CANCELLATION_POLICY_NOT_FOUND") {
      return { kind: "not-registered" };
    }
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    return { kind: "unavailable" };
  }
}

/** 취소 규정 저장: PUT. 저장할 때마다 새 버전이 되고, 이미 받은 예약은 예약할 때의 규정을 따릅니다 */
export async function replaceCancellationPolicy(
  session: OperatorSession,
  templeUuid: string,
  rules: PolicyRule[],
): Promise<{ kind: "ok" } | { kind: ReplacePolicyFailure }> {
  try {
    await serverApiRequest<unknown>(
      policyPath(templeUuid),
      requestInit(session, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    if (error.status === 400 && error.code === "DUPLICATE_POLICY_DEADLINE") {
      return { kind: "duplicate-deadline" };
    }
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status >= 500) {
      console.error("[temple] 취소 규정 저장 API 실패", {
        status: error.status,
        code: error.code ?? "UNKNOWN",
      });
    }
    return { kind: "unavailable" };
  }
}
