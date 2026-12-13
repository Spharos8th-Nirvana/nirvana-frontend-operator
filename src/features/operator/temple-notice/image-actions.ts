"use server";

/**
 * 공지 본문 사진 올리기 (사찰·프로그램 사진과 같은 흐름)
 * 1. 업로드 주소 받기 → 2. 브라우저가 S3에 직접 PUT → 3. Media 서비스에 등록하고 본문에 넣을 주소 받기
 * 본문과 사진의 연결은 공지를 저장할 때 커뮤니티 서비스가 처리합니다.
 */
import { registerMedia } from "@/features/operator/api/operator-program-image-api";
import { createMediaPresignedUrl } from "@/features/operator/api/s3-presigned-url";
import { getOperatorSession } from "@/features/operator/auth/session";
import {
  STORAGE_KEY_PATTERN,
  checkImageFile,
  imageExtensionByMimeType,
  isImageMimeType,
  type ImageFileMetadata,
} from "@/features/operator/program-image/image-rules";

type Failure = { ok: false; message: string };

const unauthorized: Failure = { ok: false, message: "로그인이 끝났어요. 다시 로그인해 주세요." };
const invalid: Failure = { ok: false, message: "사진 정보를 확인해 주세요." };

function isMetadata(value: unknown): value is ImageFileMetadata {
  if (!value || typeof value !== "object") return false;
  const file = value as Record<string, unknown>;
  return (
    typeof file.originalFileName === "string" &&
    typeof file.mimeType === "string" &&
    typeof file.fileSize === "number"
  );
}

/** 1단계: S3에 올릴 주소 받기 */
export async function prepareNoticeImageUpload(
  file: ImageFileMetadata,
): Promise<{ ok: true; uploadUrl: string; storageKey: string } | Failure> {
  if (!isMetadata(file)) return invalid;
  const problem = checkImageFile(file);
  if (problem || !isImageMimeType(file.mimeType)) {
    return { ok: false, message: problem ?? invalid.message };
  }
  if (!(await getOperatorSession())) return unauthorized;

  try {
    return { ok: true, ...(await createMediaPresignedUrl(file.mimeType, file.fileSize)) };
  } catch {
    console.error("[media] 공지 사진 업로드 주소 발급 실패");
    return { ok: false, message: "사진 올릴 준비를 하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

/** 3단계: 올린 파일을 Media에 등록하고 본문에 넣을 주소 받기 */
export async function registerNoticeImage(
  file: ImageFileMetadata & { storageKey: string },
): Promise<{ ok: true; mediaUrl: string } | Failure> {
  if (
    !isMetadata(file) ||
    typeof file.storageKey !== "string" ||
    !STORAGE_KEY_PATTERN.test(file.storageKey) ||
    checkImageFile(file) ||
    !isImageMimeType(file.mimeType) ||
    !file.storageKey.endsWith(`.${imageExtensionByMimeType[file.mimeType]}`)
  ) {
    return invalid;
  }

  const session = await getOperatorSession();
  if (!session) return unauthorized;

  const media = await registerMedia(session, {
    originalFileName: file.originalFileName,
    mimeType: file.mimeType,
    fileSize: file.fileSize,
    storageKey: file.storageKey,
  });
  if (media.kind === "ok") return { ok: true, mediaUrl: media.mediaUrl };
  if (media.kind === "unauthorized") return unauthorized;
  return {
    ok: false,
    message:
      media.kind === "invalid"
        ? "사진을 등록하지 못했어요. 파일을 확인해 주세요."
        : "사진을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.",
  };
}
