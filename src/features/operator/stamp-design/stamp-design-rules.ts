/**
 * 스탬프 도안 규칙 (화면과 서버가 함께 씁니다)
 * - 길이: program-temple StampDesignInputLimits (이름 100자, 설명·변경 이유 255자)
 * - 이미지: PNG만 받습니다. 도장은 배경이 투명해야 하고, 목록 응답에 이미지 주소가 없어
 *   "CDN 주소 + media/{mediaUuid}.png" 규칙으로 미리보기 주소를 만들기 때문입니다.
 */
import {
  checkImageFile,
  type ImageFileMetadata,
} from "@/features/operator/program-image/image-rules";

export const STAMP_DESIGN_LIMITS = {
  nameMax: 100,
  descriptionMax: 255,
  changeReasonMax: 255,
} as const;

export const STAMP_IMAGE_MIME_TYPE = "image/png";

export type StampDesignStatus = "DRAFT" | "ACTIVE" | "DISABLED";

export const stampDesignStatusLabels: Record<StampDesignStatus, string> = {
  DRAFT: "초안",
  ACTIVE: "사용 중",
  DISABLED: "사용 끝남",
};

export type StampDesignFormValues = {
  name: string;
  description: string;
  changeReason: string;
};

/** 문제가 있으면 안내 문구, 괜찮으면 null */
export function checkStampImageFile(file: ImageFileMetadata): string | null {
  if (file.mimeType !== STAMP_IMAGE_MIME_TYPE) return "스탬프 도안은 PNG 파일만 올릴 수 있어요.";
  return checkImageFile(file);
}

/** 칸 이름별 안내 문구. 문제가 없으면 빈 객체 */
export function validateStampDesignForm(
  values: StampDesignFormValues,
): Partial<Record<keyof StampDesignFormValues, string>> {
  const errors: Partial<Record<keyof StampDesignFormValues, string>> = {};
  const name = values.name.trim();
  if (!name) errors.name = "도안 이름을 입력해 주세요.";
  else if (name.length > STAMP_DESIGN_LIMITS.nameMax)
    errors.name = `도안 이름은 ${STAMP_DESIGN_LIMITS.nameMax}자 이하로 입력해 주세요.`;
  if (values.description.trim().length > STAMP_DESIGN_LIMITS.descriptionMax)
    errors.description = `설명은 ${STAMP_DESIGN_LIMITS.descriptionMax}자 이하로 입력해 주세요.`;
  if (values.changeReason.trim().length > STAMP_DESIGN_LIMITS.changeReasonMax)
    errors.changeReason = `변경 이유는 ${STAMP_DESIGN_LIMITS.changeReasonMax}자 이하로 입력해 주세요.`;
  return errors;
}
