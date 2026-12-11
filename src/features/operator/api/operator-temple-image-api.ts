import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";
import type { TempleImage } from "@/features/operator/api/operator-temple-api";

type OperatorSession = { accessToken: string };

export type ReplaceTempleImagesFailure =
  "too-many" | "invalid" | "not-found" | "unauthorized" | "forbidden" | "unavailable";

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

/** 사찰 사진 전체 교체: PUT /api/v1/temples/{templeUuid}/images (탭 안에서는 보낸 순서가 노출 순서) */
export async function replaceTempleImages(
  session: OperatorSession,
  templeUuid: string,
  images: TempleImage[],
): Promise<{ kind: "ok" } | { kind: ReplaceTempleImagesFailure }> {
  try {
    await serverApiRequest<unknown>(
      `/api/v1/temples/${encodeURIComponent(templeUuid)}/images`,
      requestInit(session, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images }),
      }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (!(error instanceof ApiError)) return { kind: "unavailable" };
    console.error("[temple] 사찰 사진 교체 API 실패", {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
    if (error.status === 400 && error.code === "TOO_MANY_TEMPLE_IMAGES") {
      return { kind: "too-many" };
    }
    if (error.status === 400) return { kind: "invalid" };
    if (error.status === 401) return { kind: "unauthorized" };
    if (error.status === 403) return { kind: "forbidden" };
    if (error.status === 404) return { kind: "not-found" };
    return { kind: "unavailable" };
  }
}
