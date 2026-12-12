"use server";

/**
 * 스탬프 도안 저장 · 초안 수정 · 활성화
 * 사찰 번호는 늘 서버에서 내 사찰을 다시 조회해 씁니다. 화면이 보낸 사찰 번호는 받지 않습니다.
 * 도안 관련 API는 모두 대표 운영자(OWNER)만 쓸 수 있습니다.
 */
import { revalidatePath } from "next/cache";

import { registerMedia } from "@/features/operator/api/operator-program-image-api";
import {
  activateStampDesign,
  createStampDesign,
  getStampDesigns,
  updateStampDesign,
  type StampDesignFailure,
} from "@/features/operator/api/operator-stamp-design-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { createMediaPresignedUrl } from "@/features/operator/api/s3-presigned-url";
import { getOperatorSession } from "@/features/operator/auth/session";
import {
  STORAGE_KEY_PATTERN,
  type ImageFileMetadata,
} from "@/features/operator/program-image/image-rules";

import {
  STAMP_IMAGE_MIME_TYPE,
  checkStampImageFile,
  validateStampDesignForm,
  type StampDesignFormValues,
} from "./stamp-design-rules";

export type StampDesignActionResult = { ok: true } | { ok: false; message: string };
export type PrepareStampUploadResult =
  { ok: true; uploadUrl: string; storageKey: string } | { ok: false; message: string };
export type SaveStampDesignInput = {
  /** 있으면 그 초안을 고치고, 없으면 새 초안을 저장합니다 */
  stampDesignUuid?: string;
  values: StampDesignFormValues;
  /** 새 이미지를 올렸을 때만. 초안 수정에서 없으면 지금 이미지를 그대로 씁니다 */
  image?: ImageFileMetadata & { storageKey: string };
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const messages: Record<StampDesignFailure | "no-image" | "image", string> = {
  invalid: "입력한 내용을 확인해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "스탬프 도안은 사찰 대표 운영자만 관리할 수 있어요.",
  "not-found": "도안을 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  "not-draft": "초안 상태의 도안만 고치거나 사용할 수 있어요. 새로고침해서 확인해 주세요.",
  "media-used": "이미 다른 도안에 쓴 이미지예요. 새 이미지를 올려 주세요.",
  unavailable: "지금은 도안을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
  "no-image": "도안 이미지를 올려 주세요.",
  image: "도안 이미지를 등록하지 못했어요. 파일을 확인해 주세요.",
};

const isMetadata = (value: unknown): value is ImageFileMetadata =>
  Boolean(value) &&
  typeof value === "object" &&
  typeof (value as ImageFileMetadata).originalFileName === "string" &&
  typeof (value as ImageFileMetadata).mimeType === "string" &&
  typeof (value as ImageFileMetadata).fileSize === "number";

const isValues = (value: unknown): value is StampDesignFormValues =>
  Boolean(value) &&
  typeof value === "object" &&
  typeof (value as StampDesignFormValues).name === "string" &&
  typeof (value as StampDesignFormValues).description === "string" &&
  typeof (value as StampDesignFormValues).changeReason === "string";

/** 세션 · 내 사찰 확인 */
async function loadTemple() {
  const session = await getOperatorSession();
  if (!session) return { ok: false as const, message: messages.unauthorized };

  const result = await getMyTemple(session);
  if (result.kind === "ok") {
    return { ok: true as const, session, templeUuid: result.temple.templeUuid };
  }
  if (result.kind === "unauthorized") return { ok: false as const, message: messages.unauthorized };
  if (result.kind === "forbidden") return { ok: false as const, message: messages.forbidden };
  return {
    ok: false as const,
    message: "사찰 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
  };
}

/** 1단계: S3에 올릴 주소 받기 (PNG만) */
export async function prepareStampImageUpload(
  file: ImageFileMetadata,
): Promise<PrepareStampUploadResult> {
  if (!isMetadata(file)) return { ok: false, message: "이미지 정보를 확인해 주세요." };
  const problem = checkStampImageFile(file);
  if (problem) return { ok: false, message: problem };

  const loaded = await loadTemple();
  if (!loaded.ok) return loaded;

  try {
    return { ok: true, ...(await createMediaPresignedUrl(STAMP_IMAGE_MIME_TYPE, file.fileSize)) };
  } catch {
    console.error("[media] 업로드 주소 발급 실패");
    return { ok: false, message: "이미지 올릴 준비를 하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

/** 2단계(S3 업로드 뒤): 이미지를 Media에 등록하고 도안을 저장 또는 초안 수정 */
export async function saveStampDesign(
  input: SaveStampDesignInput,
): Promise<StampDesignActionResult> {
  if (!input || typeof input !== "object" || !isValues(input.values)) {
    return { ok: false, message: messages.invalid };
  }
  const { stampDesignUuid, values, image } = input;
  if (stampDesignUuid !== undefined && !UUID_PATTERN.test(stampDesignUuid)) {
    return { ok: false, message: messages.invalid };
  }
  if (Object.keys(validateStampDesignForm(values)).length > 0) {
    return { ok: false, message: messages.invalid };
  }
  if (
    image !== undefined &&
    (!isMetadata(image) ||
      checkStampImageFile(image) ||
      typeof image.storageKey !== "string" ||
      !STORAGE_KEY_PATTERN.test(image.storageKey) ||
      !image.storageKey.endsWith(".png"))
  ) {
    return { ok: false, message: messages.image };
  }
  if (!stampDesignUuid && !image) return { ok: false, message: messages["no-image"] };

  const loaded = await loadTemple();
  if (!loaded.ok) return loaded;

  // 초안 수정이면 서버에서 그 도안이 초안인지, 지금 이미지가 무엇인지 다시 확인합니다
  let mediaUuid: string | undefined;
  if (stampDesignUuid) {
    const list = await getStampDesigns(loaded.session, loaded.templeUuid);
    if (list.kind !== "ok") return { ok: false, message: messages[list.kind] };
    const design = list.designs.find((item) => item.stampDesignUuid === stampDesignUuid);
    if (!design) return { ok: false, message: messages["not-found"] };
    if (design.status !== "DRAFT") return { ok: false, message: messages["not-draft"] };
    mediaUuid = design.mediaUuid;
  }

  if (image) {
    const media = await registerMedia(loaded.session, {
      originalFileName: image.originalFileName,
      mimeType: image.mimeType,
      fileSize: image.fileSize,
      storageKey: image.storageKey,
    });
    if (media.kind !== "ok") {
      return {
        ok: false,
        message:
          media.kind === "unauthorized"
            ? messages.unauthorized
            : media.kind === "invalid"
              ? messages.image
              : messages.unavailable,
      };
    }
    mediaUuid = media.mediaUuid;
  }
  if (!mediaUuid) return { ok: false, message: messages["no-image"] };

  const body = {
    mediaUuid,
    name: values.name.trim(),
    description: values.description.trim() || null,
    changeReason: values.changeReason.trim() || null,
  };
  const result = stampDesignUuid
    ? await updateStampDesign(loaded.session, loaded.templeUuid, stampDesignUuid, body)
    : await createStampDesign(loaded.session, loaded.templeUuid, body);
  if (result.kind !== "ok") return { ok: false, message: messages[result.kind] };

  revalidatePath("/stamp");
  return { ok: true };
}

/** 초안을 사용 중으로. 쓰던 도안은 사용 끝남이 되고, 이미 받은 스탬프는 그대로입니다 */
export async function activateStampDesignAction(
  stampDesignUuid: string,
): Promise<StampDesignActionResult> {
  if (typeof stampDesignUuid !== "string" || !UUID_PATTERN.test(stampDesignUuid)) {
    return { ok: false, message: messages.invalid };
  }
  const loaded = await loadTemple();
  if (!loaded.ok) return loaded;

  const result = await activateStampDesign(loaded.session, loaded.templeUuid, stampDesignUuid);
  if (result.kind !== "ok") {
    return {
      ok: false,
      message:
        result.kind === "unavailable"
          ? "지금은 도안을 사용으로 바꾸지 못했어요. 잠시 후 다시 시도해 주세요."
          : messages[result.kind],
    };
  }

  revalidatePath("/stamp");
  return { ok: true };
}
