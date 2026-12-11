import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import type { ProgramImage } from "@/features/operator/api/operator-schedule-api";
import type { ImageFileMetadata } from "@/features/operator/program-image/image-rules";

type OperatorSession = { accessToken: string };

export type RegisterMediaResult =
  | { kind: "ok"; mediaUuid: string; mediaUrl: string }
  | { kind: "invalid" | "unauthorized" | "unavailable" };

export type ReplaceImagesFailure =
  "invalid" | "image-required" | "not-found" | "unauthorized" | "forbidden" | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object");

/** S3 업로드가 끝난 파일을 Media 서비스에 등록: POST /api/v1/media */
export async function registerMedia(
  session: OperatorSession,
  file: ImageFileMetadata & { storageKey: string },
): Promise<RegisterMediaResult> {
  try {
    const response = await serverApiRequest<unknown>(
      "/api/v1/media",
      requestInit(session, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: [file] }),
      }),
    );
    const item = isRecord(response) && Array.isArray(response.data) ? response.data[0] : undefined;
    if (
      !isRecord(item) ||
      typeof item.mediaUuid !== "string" ||
      typeof item.mediaUrl !== "string"
    ) {
      return { kind: "unavailable" };
    }
    return { kind: "ok", mediaUuid: item.mediaUuid, mediaUrl: item.mediaUrl };
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return { kind: "invalid" };
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      return { kind: "unauthorized" };
    }
    if (error instanceof ApiError) {
      console.error("[media] 미디어 등록 API 실패", {
        status: error.status,
        code: error.code ?? "UNKNOWN",
      });
    }
    return { kind: "unavailable" };
  }
}

/** 프로그램 사진 전체 교체: PUT /api/v1/programs/{programUuid}/images (보낸 순서가 노출 순서) */
export async function replaceProgramImages(
  session: OperatorSession,
  programUuid: string,
  items: ProgramImage[],
): Promise<{ kind: "ok" } | { kind: ReplaceImagesFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/programs/${encodeURIComponent(programUuid)}/images`,
      requestInit(session, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    if (error.code === "PROGRAM_IMAGE_REQUIRED") return { kind: "image-required" };
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    console.error("[program] 사진 교체 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    return { kind: "unavailable" };
  }
}
