import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import type { StampDesignStatus } from "@/features/operator/stamp-design/stamp-design-rules";

type OperatorSession = { accessToken: string };

export type StampDesign = {
  stampDesignUuid: string;
  versionNo: number;
  status: StampDesignStatus;
  mediaUuid: string;
  /** 응답에 이미지 주소가 없어 CDN 규칙으로 만든 주소. CDN 설정이 없으면 null */
  imageUrl: string | null;
  name: string;
  description: string | null;
  changeReason: string | null;
  createdAt: string | null;
};

export type StampDesignFailure =
  | "invalid"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "not-draft"
  | "media-used"
  | "unavailable";

export type StampDesignListResult =
  | { kind: "ok"; designs: StampDesign[] }
  | { kind: Exclude<StampDesignFailure, "not-draft" | "media-used"> };

export type StampDesignBody = {
  mediaUuid: string;
  name: string;
  description: string | null;
  changeReason: string | null;
};

const statuses = new Set<string>(["DRAFT", "ACTIVE", "DISABLED"]);
const MEDIA_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const basePath = (templeUuid: string) =>
  `/api/v1/temples/${encodeURIComponent(templeUuid)}/stamp-designs`;

/**
 * 도안 이미지 주소: MEDIA_CDN_BASE_URL + media/{mediaUuid}.png
 * Media 서비스가 mediaUrl 을 "CDN 주소 + storageKey" 로 만들고, 도안은 PNG만 받으므로 같은 주소가 됩니다.
 */
function stampImageUrl(mediaUuid: string): string | null {
  const base = process.env.MEDIA_CDN_BASE_URL;
  if (!base || !MEDIA_UUID_PATTERN.test(mediaUuid)) return null;
  try {
    const url = new URL(
      `media/${mediaUuid.toLowerCase()}.png`,
      base.endsWith("/") ? base : `${base}/`,
    );
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

function toStampDesign(item: unknown): StampDesign | null {
  if (!item || typeof item !== "object") return null;
  const row = item as Record<string, unknown>;
  const { stampDesignUuid, versionNo, status, mediaUuid, name } = row;
  if (
    typeof stampDesignUuid !== "string" ||
    typeof versionNo !== "number" ||
    typeof status !== "string" ||
    !statuses.has(status) ||
    typeof mediaUuid !== "string" ||
    typeof name !== "string"
  ) {
    return null;
  }
  return {
    stampDesignUuid,
    versionNo,
    status: status as StampDesignStatus,
    mediaUuid,
    imageUrl: stampImageUrl(mediaUuid),
    name,
    description: text(row.description),
    changeReason: text(row.changeReason),
    createdAt: text(row.createdAt),
  };
}

function toFailure(error: unknown, label: string): StampDesignFailure {
  if (!(error instanceof ApiError)) return "unavailable";
  console.error(`[stamp-design] ${label} API 실패`, {
    status: error.status,
    code: error.code ?? "UNKNOWN",
  });
  if (error.status === 400) return "invalid";
  if (error.status === 401) return "unauthorized";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "not-found";
  if (error.status === 409 && error.code === "STAMP_DESIGN_NOT_DRAFT") return "not-draft";
  if (error.status === 409 && error.code === "STAMP_DESIGN_MEDIA_ALREADY_USED") return "media-used";
  return "unavailable";
}

/** 도안 목록 (최신 버전부터): GET /api/v1/temples/{templeUuid}/stamp-designs. 대표 운영자만 */
export async function getStampDesigns(
  session: OperatorSession,
  templeUuid: string,
): Promise<StampDesignListResult> {
  try {
    const response = await serverApiRequest<{ success?: unknown; data?: unknown } | null>(
      basePath(templeUuid),
      requestInit(session),
    );
    const data = response?.data;
    if (response?.success !== true || !Array.isArray(data)) return { kind: "unavailable" };
    const designs = data.map(toStampDesign);
    if (designs.some((design) => design === null)) return { kind: "unavailable" };
    return { kind: "ok", designs: designs as StampDesign[] };
  } catch (error) {
    const failure = toFailure(error, "도안 목록");
    return { kind: failure === "not-draft" || failure === "media-used" ? "unavailable" : failure };
  }
}

async function send(
  session: OperatorSession,
  path: string,
  method: "POST" | "PUT",
  label: string,
  body?: StampDesignBody,
): Promise<{ kind: "ok" } | { kind: StampDesignFailure }> {
  try {
    await serverApiRequest<unknown>(
      path,
      requestInit(session, {
        method,
        ...(body && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toFailure(error, label) };
  }
}

/** 새 초안 저장: POST …/stamp-designs → 201 (저장할 때마다 새 버전) */
export function createStampDesign(
  session: OperatorSession,
  templeUuid: string,
  body: StampDesignBody,
) {
  return send(session, basePath(templeUuid), "POST", "도안 저장", body);
}

/** 초안 수정: PUT …/stamp-designs/{stampDesignUuid} (초안만) */
export function updateStampDesign(
  session: OperatorSession,
  templeUuid: string,
  stampDesignUuid: string,
  body: StampDesignBody,
) {
  return send(
    session,
    `${basePath(templeUuid)}/${encodeURIComponent(stampDesignUuid)}`,
    "PUT",
    "도안 수정",
    body,
  );
}

/** 초안 활성화: POST …/stamp-designs/{stampDesignUuid}/activation. 쓰던 도안은 사용 끝남이 됩니다 */
export function activateStampDesign(
  session: OperatorSession,
  templeUuid: string,
  stampDesignUuid: string,
) {
  return send(
    session,
    `${basePath(templeUuid)}/${encodeURIComponent(stampDesignUuid)}/activation`,
    "POST",
    "도안 활성화",
  );
}
