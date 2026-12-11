"use server";

/**
 * 프로그램 사진 올리기 · 대표 바꾸기 · 지우기
 * 사진 목록은 늘 서버에서 프로그램을 다시 조회해 만듭니다. 화면이 보낸 주소는 쓰지 않습니다.
 */
import { revalidatePath } from "next/cache";

import {
  registerMedia,
  replaceProgramImages,
  type ReplaceImagesFailure,
} from "@/features/operator/api/operator-program-image-api";
import { getMyProgram, type ProgramImage } from "@/features/operator/api/operator-schedule-api";
import { createMediaPresignedUrl } from "@/features/operator/api/s3-presigned-url";
import { getOperatorSession } from "@/features/operator/auth/session";

import {
  PROGRAM_IMAGE_LIMITS,
  STORAGE_KEY_PATTERN,
  checkImageFile,
  imageExtensionByMimeType,
  isImageMimeType,
  type ImageFileMetadata,
} from "./image-rules";

export type ImageActionResult = { ok: true } | { ok: false; message: string };
export type PrepareUploadResult =
  { ok: true; uploadUrl: string; storageKey: string } | { ok: false; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const messages = {
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "사진은 사찰 대표 운영자만 바꿀 수 있어요.",
  "not-found": "프로그램을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unavailable: "지금은 사진을 바꿀 수 없어요. 잠시 후 다시 시도해 주세요.",
  full: `사진은 최대 ${PROGRAM_IMAGE_LIMITS.maxImages}장까지 올릴 수 있어요.`,
} as const;

const replaceMessages: Record<ReplaceImagesFailure, string> = {
  invalid: "사진 목록이 올바르지 않아요. 새로고침 후 다시 시도해 주세요.",
  "image-required": "판매 중인 프로그램은 사진이 1장 이상 있어야 해요. 판매를 멈춘 뒤 지워 주세요.",
  "not-found": messages["not-found"],
  unauthorized: messages.unauthorized,
  forbidden: messages.forbidden,
  unavailable: messages.unavailable,
};

const isMetadata = (value: unknown): value is ImageFileMetadata =>
  Boolean(value) &&
  typeof value === "object" &&
  typeof (value as ImageFileMetadata).originalFileName === "string" &&
  typeof (value as ImageFileMetadata).mimeType === "string" &&
  typeof (value as ImageFileMetadata).fileSize === "number";

/** 세션 · 프로그램 확인. 내 사찰 프로그램이 아니면 여기서 막힙니다 */
async function loadProgram(programUuid: unknown) {
  if (typeof programUuid !== "string" || !UUID_PATTERN.test(programUuid)) {
    return { ok: false as const, message: messages["not-found"] };
  }
  const session = await getOperatorSession();
  if (!session) return { ok: false as const, message: messages.unauthorized };

  const result = await getMyProgram(session, programUuid);
  if (result.kind !== "ok") return { ok: false as const, message: messages[result.kind] };
  return { ok: true as const, session, programUuid, images: result.program.images };
}

async function saveImages(
  loaded: { session: { accessToken: string }; programUuid: string },
  images: ProgramImage[],
): Promise<ImageActionResult> {
  const result = await replaceProgramImages(loaded.session, loaded.programUuid, images);
  if (result.kind !== "ok") return { ok: false, message: replaceMessages[result.kind] };
  revalidatePath(`/programs/${loaded.programUuid}`);
  return { ok: true };
}

/** 1단계: S3에 올릴 주소 받기 */
export async function prepareProgramImageUpload(
  programUuid: string,
  file: ImageFileMetadata,
): Promise<PrepareUploadResult> {
  if (!isMetadata(file)) return { ok: false, message: "사진 정보를 확인해 주세요." };
  const problem = checkImageFile(file);
  if (problem || !isImageMimeType(file.mimeType)) {
    return { ok: false, message: problem ?? "사진 정보를 확인해 주세요." };
  }

  const loaded = await loadProgram(programUuid);
  if (!loaded.ok) return loaded;
  if (loaded.images.length >= PROGRAM_IMAGE_LIMITS.maxImages) {
    return { ok: false, message: messages.full };
  }

  try {
    return { ok: true, ...(await createMediaPresignedUrl(file.mimeType, file.fileSize)) };
  } catch {
    console.error("[media] 업로드 주소 발급 실패");
    return { ok: false, message: "사진 올릴 준비를 하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

/** 3단계: S3에 올린 파일을 Media에 등록하고 프로그램 사진 끝에 붙이기 */
export async function attachProgramImage(
  programUuid: string,
  file: ImageFileMetadata & { storageKey: string },
): Promise<ImageActionResult> {
  if (
    !isMetadata(file) ||
    typeof file.storageKey !== "string" ||
    !STORAGE_KEY_PATTERN.test(file.storageKey) ||
    checkImageFile(file) ||
    !isImageMimeType(file.mimeType) ||
    !file.storageKey.endsWith(`.${imageExtensionByMimeType[file.mimeType]}`)
  ) {
    return { ok: false, message: "사진 정보를 확인해 주세요." };
  }

  const loaded = await loadProgram(programUuid);
  if (!loaded.ok) return loaded;
  if (loaded.images.length >= PROGRAM_IMAGE_LIMITS.maxImages) {
    return { ok: false, message: messages.full };
  }

  const media = await registerMedia(loaded.session, {
    originalFileName: file.originalFileName,
    mimeType: file.mimeType,
    fileSize: file.fileSize,
    storageKey: file.storageKey,
  });
  if (media.kind !== "ok") {
    return {
      ok: false,
      message:
        media.kind === "unauthorized"
          ? messages.unauthorized
          : media.kind === "invalid"
            ? "사진을 등록하지 못했어요. 파일을 확인해 주세요."
            : "사진을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.",
    };
  }

  // 첫 사진이면 대표 사진으로
  return saveImages(loaded, [
    ...loaded.images,
    {
      mediaUuid: media.mediaUuid,
      mediaUrl: media.mediaUrl,
      thumbnailed: loaded.images.length === 0,
    },
  ]);
}

/** 대표 사진 바꾸기 */
export async function setProgramThumbnail(
  programUuid: string,
  mediaUuid: string,
): Promise<ImageActionResult> {
  const loaded = await loadProgram(programUuid);
  if (!loaded.ok) return loaded;
  if (!loaded.images.some((image) => image.mediaUuid === mediaUuid)) {
    return { ok: false, message: replaceMessages.invalid };
  }
  return saveImages(
    loaded,
    loaded.images.map((image) => ({ ...image, thumbnailed: image.mediaUuid === mediaUuid })),
  );
}

/** 사진 지우기. 대표 사진을 지우면 남은 첫 사진이 대표가 됩니다 */
export async function removeProgramImage(
  programUuid: string,
  mediaUuid: string,
): Promise<ImageActionResult> {
  const loaded = await loadProgram(programUuid);
  if (!loaded.ok) return loaded;
  if (!loaded.images.some((image) => image.mediaUuid === mediaUuid)) {
    return { ok: false, message: replaceMessages.invalid };
  }

  const rest = loaded.images.filter((image) => image.mediaUuid !== mediaUuid);
  const hasThumbnail = rest.some((image) => image.thumbnailed);
  return saveImages(
    loaded,
    rest.map((image, index) => ({
      ...image,
      thumbnailed: hasThumbnail ? image.thumbnailed : index === 0,
    })),
  );
}
