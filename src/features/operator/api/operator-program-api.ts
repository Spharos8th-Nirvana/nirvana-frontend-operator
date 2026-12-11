import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import {
  toCreateProgramBody,
  type ProgramFormValues,
} from "@/features/operator/program/program-form";

type OperatorSession = { accessToken: string };

export type ProgramStatus = "ACTIVE" | "SUSPENDED";

export type ProgramSummary = {
  programUuid: string;
  templeUuid: string;
  templeName: string | null;
  region: string | null;
  name: string;
  category: string;
  adultPrice: number;
  youthPrice: number;
  nights: number | null;
  languageSupport: boolean | null;
  status: ProgramStatus;
  thumbnailUrl: string | null;
};

export type ProgramListResult =
  | {
      kind: "ok";
      programs: ProgramSummary[];
      page: number;
      size: number;
      totalElements: number;
      totalPages: number;
    }
  | { kind: "unauthorized" | "forbidden" | "unavailable" };

export type CreateProgramFailure =
  | "invalid"
  | "cancellation-policy-required"
  | "temple-unavailable"
  | "invalid-period"
  | "unauthorized"
  | "forbidden"
  | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);

  return {
    ...init,
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object");

function parseList(payload: unknown) {
  if (!isRecord(payload) || payload.success !== true || !isRecord(payload.data)) {
    return null;
  }

  const data = payload.data;
  const rows = data.content;

  if (!Array.isArray(rows)) return null;

  const programs: ProgramSummary[] = [];

  for (const item of rows) {
    if (
      !isRecord(item) ||
      typeof item.programUuid !== "string" ||
      typeof item.templeUuid !== "string" ||
      typeof item.name !== "string"
    ) {
      return null;
    }

    programs.push({
      programUuid: item.programUuid,
      templeUuid: item.templeUuid,
      templeName: typeof item.templeName === "string" ? item.templeName : null,
      region: typeof item.region === "string" ? item.region : null,
      name: item.name,
      category: typeof item.category === "string" ? item.category : "OTHER",
      adultPrice: typeof item.adultPrice === "number" ? item.adultPrice : 0,
      youthPrice: typeof item.youthPrice === "number" ? item.youthPrice : 0,
      nights: typeof item.nights === "number" ? item.nights : null,
      languageSupport:
        typeof item.languageSupport === "boolean" ? item.languageSupport : null,
      status: item.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED",
      thumbnailUrl: typeof item.thumbnailUrl === "string" ? item.thumbnailUrl : null,
    });
  }

  return {
    programs,
    page: typeof data.page === "number" ? data.page : 0,
    size: typeof data.size === "number" ? data.size : rows.length,
    totalElements:
      typeof data.totalElements === "number" ? data.totalElements : rows.length,
    totalPages: typeof data.totalPages === "number" ? data.totalPages : 1,
  };
}

export async function getMyPrograms(
  session: OperatorSession,
  params: { page: number; size: number; status?: string; keyword?: string },
): Promise<ProgramListResult> {
  const query = new URLSearchParams({
    page: String(params.page),
    size: String(params.size),
  });

  if (params.status) query.set("status", params.status);
  if (params.keyword) query.set("keyword", params.keyword);

  try {
    const response = await serverApiRequest<unknown>(
      `/api/v1/temples/me/programs?${query}`,
      requestInit(session),
    );
    const result = parseList(response);

    return result ? { kind: "ok", ...result } : { kind: "unavailable" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return { kind: "unauthorized" };
    }
    if (error instanceof ApiError && error.status === 403) {
      return { kind: "forbidden" };
    }
    return { kind: "unavailable" };
  }
}

export async function createProgram(
  session: OperatorSession,
  values: ProgramFormValues,
  templeUuid: string,
): Promise<{ kind: "ok" } | { kind: CreateProgramFailure }> {
  try {
    await serverApiRequest<unknown>(
      "/api/v1/programs",
      requestInit(session, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toCreateProgramBody(values, templeUuid)),
      }),
    );

    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
      console.error("[program] 프로그램 등록 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    if (error.status === 400 && error.code === "INVALID_PROGRAM_PERIOD") {
      return { kind: "invalid-period" };
    }
    if (error.status === 400 && error.code === "TEMPLE_NOT_AVAILABLE") {
      return { kind: "temple-unavailable" };
    }
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 409 && error.code === "CANCELLATION_POLICY_REQUIRED") {
      return { kind: "cancellation-policy-required" };
    }
    return { kind: "unavailable" };
  }
}