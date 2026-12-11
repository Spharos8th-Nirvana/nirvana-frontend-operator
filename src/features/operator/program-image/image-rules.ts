/**
 * 프로그램 사진 규칙 (화면과 서버가 함께 씁니다)
 * - Media 서비스: JPEG · PNG · WebP, 1장 10MB 이하
 * - program-temple: 프로그램당 최대 10장, 대표 사진은 정확히 1장
 */

export const PROGRAM_IMAGE_LIMITS = {
  maxImages: 10,
  maxFileSize: 10_485_760,
} as const;

export const imageExtensionByMimeType = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type ImageMimeType = keyof typeof imageExtensionByMimeType;

export const IMAGE_ACCEPT = Object.keys(imageExtensionByMimeType).join(",");

export type ImageFileMetadata = {
  originalFileName: string;
  mimeType: string;
  fileSize: number;
};

export function isImageMimeType(value: string): value is ImageMimeType {
  return Object.hasOwn(imageExtensionByMimeType, value);
}

/** 문제가 있으면 안내 문구, 괜찮으면 null */
export function checkImageFile(file: ImageFileMetadata): string | null {
  const name = file.originalFileName.trim();
  if (!name || name.length > 255) return "파일 이름을 확인해 주세요. (255자 이하)";
  if (!isImageMimeType(file.mimeType)) return "JPG · PNG · WebP 사진만 올릴 수 있어요.";
  if (!Number.isInteger(file.fileSize) || file.fileSize < 1) return "빈 파일은 올릴 수 없어요.";
  if (file.fileSize > PROGRAM_IMAGE_LIMITS.maxFileSize)
    return "사진은 1장에 10MB 이하만 올릴 수 있어요.";
  return null;
}

/** S3 저장 위치: media/{uuid}.확장자 (Media 서비스 규칙과 같음) */
export const STORAGE_KEY_PATTERN =
  /^media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;
