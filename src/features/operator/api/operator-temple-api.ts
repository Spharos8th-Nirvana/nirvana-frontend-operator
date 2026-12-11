import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import { toCreateTempleBody, type TempleFormValues } from "@/features/operator/temple/temple-form";

type OperatorSession = { accessToken: string };

export type TempleStatus = "PREPARING" | "ACTIVE" | "INACTIVE" | "CLOSED";

export type Region = { code: string; name: string };

/** 사찰 사진이 보이는 탭: 소개 / 시설 안내 */
export type TempleImageUsage = "INTRODUCTION" | "GUIDE";

export type TempleImage = {
  mediaUuid: string;
  usageType: TempleImageUsage;
  mediaUrl: string;
  representative: boolean;
};

export type MyTemple = {
  templeUuid: string;
  name: string;
  region: string;
  postalCode: string;
  address: string;
  addressDetail: string | null;
  contactNumber: string;
  introduction: string | null;
  facilities: string | null;
  status: TempleStatus;
  maxConcurrentCapacity: number | null;
  business: { registrationType: "BUSINESS" | "UNIQUE_NUMBER"; registrationNumber: string } | null;
  /** 서버가 탭별로 묶어 탭 안 순서대로 줍니다 */
  images: TempleImage[];
};

export type MyTempleResult =
  | { kind: "ok"; temple: MyTemple }
  | { kind: "not-registered" | "unauthorized" | "forbidden" | "unavailable" };

export type CreateTempleFailure =
  | "invalid"
  | "invalid-region"
  | "not-approved"
  | "already-registered"
  | "unauthorized"
  | "unavailable";

const templeStatuses = new Set<string>(["PREPARING", "ACTIVE", "INACTIVE", "CLOSED"]);

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const text = (value: unknown) => (typeof value === "string" ? value : null);

function toTempleImage(item: unknown): TempleImage | null {
  if (!item || typeof item !== "object") return null;
  const { mediaUuid, usageType, mediaUrl, representative } = item as Record<string, unknown>;
  if (
    typeof mediaUuid !== "string" ||
    typeof mediaUrl !== "string" ||
    (usageType !== "INTRODUCTION" && usageType !== "GUIDE")
  ) {
    return null;
  }
  return { mediaUuid, usageType, mediaUrl, representative: representative === true };
}

function toMyTemple(data: unknown): MyTemple | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const { templeUuid, name, region, postalCode, address, contactNumber, status } = row;
  if (
    typeof templeUuid !== "string" ||
    typeof name !== "string" ||
    typeof region !== "string" ||
    typeof postalCode !== "string" ||
    typeof address !== "string" ||
    typeof contactNumber !== "string" ||
    typeof status !== "string" ||
    !templeStatuses.has(status)
  ) {
    return null;
  }

  const images = Array.isArray(row.images) ? row.images.map(toTempleImage) : [];
  if (images.some((image) => image === null)) return null;

  const business = row.business as Record<string, unknown> | null | undefined;
  const hasBusiness =
    business &&
    (business.registrationType === "BUSINESS" || business.registrationType === "UNIQUE_NUMBER") &&
    typeof business.registrationNumber === "string";

  return {
    templeUuid,
    name,
    region,
    postalCode,
    address,
    addressDetail: text(row.addressDetail),
    contactNumber,
    introduction: text(row.introduction),
    facilities: text(row.facilities),
    status: status as TempleStatus,
    maxConcurrentCapacity:
      typeof row.maxConcurrentCapacity === "number" ? row.maxConcurrentCapacity : null,
    business: hasBusiness
      ? {
          registrationType: business.registrationType as "BUSINESS" | "UNIQUE_NUMBER",
          registrationNumber: business.registrationNumber as string,
        }
      : null,
    images: images as TempleImage[],
  };
}

/** 내 사찰: GET /api/v1/temples/me. 사찰이 없으면 404 TEMPLE_NOT_FOUND */
export async function getMyTemple(session: OperatorSession): Promise<MyTempleResult> {
  try {
    const response = await serverApiRequest<{ success?: unknown; data?: unknown } | null>(
      "/api/v1/temples/me",
      requestInit(session),
    );
    const temple = response?.success === true ? toMyTemple(response.data) : null;
    return temple ? { kind: "ok", temple } : { kind: "unavailable" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    if (error.status === 404 && error.code === "TEMPLE_NOT_FOUND")
      return { kind: "not-registered" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    return { kind: "unavailable" };
  }
}

/** 지역 목록: GET /api/v1/regions (공개). 사찰 지역은 이름이 아니라 코드(예: "11")로 저장합니다. */
export async function getRegions(): Promise<Region[] | null> {
  try {
    const response = await serverApiRequest<{ success?: unknown; data?: unknown } | null>(
      "/api/v1/regions",
      { redirect: "error", signal: AbortSignal.timeout(10_000) },
    );
    const data = response?.data;
    if (response?.success !== true || !Array.isArray(data)) return null;
    const regions = data.filter(
      (item): item is Region => typeof item?.code === "string" && typeof item?.name === "string",
    );
    return regions.length === data.length && regions.length > 0 ? regions : null;
  } catch {
    return null;
  }
}

/** 사찰 등록: POST /api/v1/temples → 201. 사업자 승인을 받은 운영자만, 승인 1건당 사찰 1곳 */
export async function createTemple(
  session: OperatorSession,
  values: TempleFormValues,
): Promise<{ kind: "ok" } | { kind: CreateTempleFailure }> {
  try {
    await serverApiRequest<unknown>(
      "/api/v1/temples",
      requestInit(session, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toCreateTempleBody(values)),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    if (error.status === 400 && error.code === "INVALID_REGION") return { kind: "invalid-region" };
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403 && error.code === "BUSINESS_NOT_APPROVED")
      return { kind: "not-approved" };
    if (error.status === 409 && error.code === "TEMPLE_ALREADY_REGISTERED") {
      return { kind: "already-registered" };
    }
    return { kind: "unavailable" };
  }
}

export type UpdateTempleFailure =
  "invalid" | "invalid-region" | "not-found" | "unauthorized" | "forbidden" | "unavailable";

/** 사찰 정보 수정: PATCH /api/v1/temples/{templeUuid} (바뀐 칸만 보냄) */
export async function updateTemple(
  session: OperatorSession,
  templeUuid: string,
  body: Record<string, string | number>,
): Promise<{ kind: "ok" } | { kind: UpdateTempleFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/temples/${encodeURIComponent(templeUuid)}`,
      requestInit(session, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error("[temple] 사찰 수정 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    if (error.status === 400 && error.code === "INVALID_REGION") return { kind: "invalid-region" };
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    return { kind: "unavailable" };
  }
}
