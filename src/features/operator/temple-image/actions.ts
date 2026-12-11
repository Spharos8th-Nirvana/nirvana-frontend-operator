"use server";

/**
 * 사찰 사진 올리기 · 대표 바꾸기 · 지우기 (소개 / 시설 안내 탭)
 * 사진 목록과 사찰 번호는 늘 서버에서 내 사찰을 다시 조회해 만듭니다. 화면이 보낸 주소는 쓰지 않습니다.
 */
import { revalidatePath } from "next/cache";

import { registerMedia } from "@/features/operator/api/operator-program-image-api";
import {
  getMyTemple,
  type TempleImage,
  type TempleImageUsage,
} from "@/features/operator/api/operator-temple-api";
import {
  replaceTempleImages,
  type ReplaceTempleImagesFailure,
} from "@/features/operator/api/operator-temple-image-api";
import { createMediaPresignedUrl } from "@/features/operator/api/s3-presigned-url";
import { getOperatorSession } from "@/features/operator/auth/session";
import {
  STORAGE_KEY_PATTERN,
  checkImageFile,
  imageExtensionByMimeType,
  isImageMimeType,
  type ImageFileMetadata,
} from "@/features/operator/program-image/image-rules";

import { TEMPLE_IMAGES_PER_TAB } from "./temple-image-rules";

export type TempleImageActionResult = { ok: true } | { ok: false; message: string };
export type PrepareTempleUploadResult =
  { ok: true; uploadUrl: string; storageKey: string } | { ok: false; message: string };

const messages = {
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "사진은 사찰 대표 운영자만 바꿀 수 있어요.",
  "not-found": "사찰 정보를 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  unavailable: "지금은 사진을 바꿀 수 없어요. 잠시 후 다시 시도해 주세요.",
  full: `사진은 탭마다 최대 ${TEMPLE_IMAGES_PER_TAB}장까지 올릴 수 있어요.`,
  invalid: "사진 목록이 올바르지 않아요. 새로고침 후 다시 시도해 주세요.",
} as const;

const replaceMessages: Record<ReplaceTempleImagesFailure, string> = {
  "too-many": messages.full,
  invalid: messages.invalid,
  "not-found": messages["not-found"],
  unauthorized: messages.unauthorized,
  forbidden: messages.forbidden,
  unavailable: messages.unavailable,
};

const isUsage = (value: unknown): value is TempleImageUsage =>
  value === "INTRODUCTION" || value === "GUIDE";

const isMetadata = (value: unknown): value is ImageFileMetadata =>
  Boolean(value) &&
  typeof value === "object" &&
  typeof (value as ImageFileMetadata).originalFileName === "string" &&
  typeof (value as ImageFileMetadata).mimeType === "string" &&
  typeof (value as ImageFileMetadata).fileSize === "number";

/** 세션 · 내 사찰 확인. 사찰 번호와 지금 사진 목록을 서버에서 받습니다 */
async function loadTemple() {
  const session = await getOperatorSession();
  if (!session) return { ok: false as const, message: messages.unauthorized };

  const result = await getMyTemple(session);
  if (result.kind === "not-registered")
    return { ok: false as const, message: messages["not-found"] };
  if (result.kind !== "ok") return { ok: false as const, message: messages[result.kind] };
  return {
    ok: true as const,
    session,
    templeUuid: result.temple.templeUuid,
    images: result.temple.images,
  };
}

const countOf = (images: TempleImage[], usage: TempleImageUsage) =>
  images.filter((image) => image.usageType === usage).length;

async function saveImages(
  loaded: { session: { accessToken: string }; templeUuid: string },
  images: TempleImage[],
): Promise<TempleImageActionResult> {
  const result = await replaceTempleImages(loaded.session, loaded.templeUuid, images);
  if (result.kind !== "ok") return { ok: false, message: replaceMessages[result.kind] };
  revalidatePath("/temple");
  return { ok: true };
}

/** 1단계: S3에 올릴 주소 받기 */
export async function prepareTempleImageUpload(
  usage: TempleImageUsage,
  file: ImageFileMetadata,
): Promise<PrepareTempleUploadResult> {
  if (!isUsage(usage) || !isMetadata(file)) {
    return { ok: false, message: "사진 정보를 확인해 주세요." };
  }
  const problem = checkImageFile(file);
  if (problem || !isImageMimeType(file.mimeType)) {
    return { ok: false, message: problem ?? "사진 정보를 확인해 주세요." };
  }

  const loaded = await loadTemple();
  if (!loaded.ok) return loaded;
  if (countOf(loaded.images, usage) >= TEMPLE_IMAGES_PER_TAB) {
    return { ok: false, message: messages.full };
  }

  try {
    return { ok: true, ...(await createMediaPresignedUrl(file.mimeType, file.fileSize)) };
  } catch {
    console.error("[media] 업로드 주소 발급 실패");
    return { ok: false, message: "사진 올릴 준비를 하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

/** 3단계: S3에 올린 파일을 Media에 등록하고 그 탭 사진 끝에 붙이기 */
export async function attachTempleImage(
  usage: TempleImageUsage,
  file: ImageFileMetadata & { storageKey: string },
): Promise<TempleImageActionResult> {
  if (
    !isUsage(usage) ||
    !isMetadata(file) ||
    typeof file.storageKey !== "string" ||
    !STORAGE_KEY_PATTERN.test(file.storageKey) ||
    checkImageFile(file) ||
    !isImageMimeType(file.mimeType) ||
    !file.storageKey.endsWith(`.${imageExtensionByMimeType[file.mimeType]}`)
  ) {
    return { ok: false, message: "사진 정보를 확인해 주세요." };
  }

  const loaded = await loadTemple();
  if (!loaded.ok) return loaded;
  if (countOf(loaded.images, usage) >= TEMPLE_IMAGES_PER_TAB) {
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

  // 사찰의 첫 사진이면 대표 사진으로 (대표는 두 탭을 통틀어 1장)
  return saveImages(loaded, [
    ...loaded.images,
    {
      mediaUuid: media.mediaUuid,
      usageType: usage,
      mediaUrl: media.mediaUrl,
      representative: loaded.images.length === 0,
    },
  ]);
}

/** 대표 사진 바꾸기 */
export async function setTempleRepresentative(mediaUuid: string): Promise<TempleImageActionResult> {
  const loaded = await loadTemple();
  if (!loaded.ok) return loaded;
  if (!loaded.images.some((image) => image.mediaUuid === mediaUuid)) {
    return { ok: false, message: messages.invalid };
  }
  return saveImages(
    loaded,
    loaded.images.map((image) => ({ ...image, representative: image.mediaUuid === mediaUuid })),
  );
}

/** 사진 지우기. 대표 사진을 지우면 소개 탭 첫 사진(없으면 남은 첫 사진)이 대표가 됩니다 */
export async function removeTempleImage(mediaUuid: string): Promise<TempleImageActionResult> {
  const loaded = await loadTemple();
  if (!loaded.ok) return loaded;
  if (!loaded.images.some((image) => image.mediaUuid === mediaUuid)) {
    return { ok: false, message: messages.invalid };
  }

  const rest = loaded.images.filter((image) => image.mediaUuid !== mediaUuid);
  if (rest.some((image) => image.representative)) return saveImages(loaded, rest);

  // 대표를 지웠으면 소개 탭 첫 사진(없으면 남은 첫 사진)을 대표로
  const next = rest.find((image) => image.usageType === "INTRODUCTION") ?? rest[0];
  return saveImages(
    loaded,
    rest.map((image) => ({ ...image, representative: image.mediaUuid === next?.mediaUuid })),
  );
}
