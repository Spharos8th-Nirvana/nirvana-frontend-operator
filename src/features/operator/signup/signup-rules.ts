/**
 * 운영자 가입 입력 규칙 (화면과 서버 액션이 함께 씁니다)
 * Auth 가입 요청(OwnerSignupRequest)과 같은 규칙이며, 최종 검증은 Auth가 합니다.
 */
import {
  validateNewPassword,
  validateOperatorName,
} from "@/features/operator/profile/validate-profile";

export const registrationTypes = [
  { value: "BUSINESS", label: "사업자등록번호" },
  { value: "UNIQUE_NUMBER", label: "고유번호" },
] as const;

export type RegistrationType = (typeof registrationTypes)[number]["value"];

export function isRegistrationType(value: string): value is RegistrationType {
  return registrationTypes.some((type) => type.value === value);
}

export type SignupAccountValues = {
  name: string;
  password: string;
  passwordConfirmation: string;
};

export type SignupBusinessValues = {
  registrationType: string;
  registrationNumber: string;
  businessName: string;
  representativeName: string;
  openingDate: string;
};

export type SignupFieldName = keyof SignupAccountValues | keyof SignupBusinessValues | "terms";
export type SignupFieldErrors = Partial<Record<SignupFieldName, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignupEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return "이메일을 입력해 주세요.";
  if (email.length > 255 || !EMAIL_PATTERN.test(email))
    return "올바른 이메일 주소를 입력해 주세요.";
  return undefined;
}

export function validateSignupCode(value: string): string | undefined {
  if (!value.trim()) return "인증번호를 입력해 주세요.";
  if (!/^\d{6}$/.test(value.trim())) return "인증번호는 숫자 6자리예요.";
  return undefined;
}

export function validateSignupAccount(values: SignupAccountValues): SignupFieldErrors {
  const errors: SignupFieldErrors = {};
  const nameError = validateOperatorName(values.name);
  if (nameError) errors.name = nameError;

  if (!values.password) errors.password = "비밀번호를 입력해 주세요.";
  else {
    const passwordError = validateNewPassword(values.password);
    if (passwordError) errors.password = passwordError;
  }

  if (!values.passwordConfirmation) {
    errors.passwordConfirmation = "비밀번호를 한 번 더 입력해 주세요.";
  } else if (values.passwordConfirmation !== values.password) {
    errors.passwordConfirmation = "비밀번호가 일치하지 않아요.";
  }
  return errors;
}

/** 한국 날짜(YYYY-MM-DD). 개업일은 오늘까지만 고를 수 있습니다 */
export function todayInKorea(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now);
}

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function validateSignupBusiness(values: SignupBusinessValues): SignupFieldErrors {
  const errors: SignupFieldErrors = {};
  if (!isRegistrationType(values.registrationType)) {
    errors.registrationType = "등록 구분을 골라 주세요.";
  }

  const number = values.registrationNumber.trim();
  if (!number) errors.registrationNumber = "등록번호를 입력해 주세요.";
  else if (!/^\d{10}$/.test(number)) {
    errors.registrationNumber = "등록번호는 하이픈 없이 숫자 10자리로 입력해 주세요.";
  }

  const businessName = values.businessName.trim();
  if (!businessName) errors.businessName = "상호(단체명)를 입력해 주세요.";
  else if ([...businessName].length > 150) {
    errors.businessName = "상호는 150자까지 입력할 수 있어요.";
  }

  const representativeName = values.representativeName.trim();
  if (!representativeName) errors.representativeName = "대표자명을 입력해 주세요.";
  else if ([...representativeName].length > 100) {
    errors.representativeName = "대표자명은 100자까지 입력할 수 있어요.";
  }

  if (!values.openingDate) errors.openingDate = "개업일을 입력해 주세요.";
  else if (!isRealDate(values.openingDate)) errors.openingDate = "개업일을 확인해 주세요.";
  else if (values.openingDate > todayInKorea()) {
    errors.openingDate = "개업일은 오늘 이전 날짜만 입력할 수 있어요.";
  }
  return errors;
}

/**
 * 증빙 파일 규칙 (Auth OwnerSignupDocument)
 * PDF · JPG · PNG, 1개 10MB 이하, 1~5개. S3 위치는 documents/{파일 UUID}.확장자
 */
export const DOCUMENT_LIMITS = {
  minCount: 1,
  maxCount: 5,
  maxFileSize: 10_485_760,
} as const;

export const documentExtensionByMimeType = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
} as const;

export type DocumentMimeType = keyof typeof documentExtensionByMimeType;

export const DOCUMENT_ACCEPT = Object.keys(documentExtensionByMimeType).join(",");

export function isDocumentMimeType(value: string): value is DocumentMimeType {
  return Object.hasOwn(documentExtensionByMimeType, value);
}

export type DocumentFileMetadata = {
  originalFileName: string;
  mimeType: string;
  fileSize: number;
};

/** 문제가 있으면 안내 문구, 괜찮으면 null */
export function checkDocumentFile(file: DocumentFileMetadata): string | null {
  const name = file.originalFileName.trim();
  if (!name || name.length > 255) return "파일 이름을 확인해 주세요. (255자 이하)";
  if (!isDocumentMimeType(file.mimeType)) return "PDF · JPG · PNG 파일만 올릴 수 있어요.";
  if (!Number.isInteger(file.fileSize) || file.fileSize < 1) return "빈 파일은 올릴 수 없어요.";
  if (file.fileSize > DOCUMENT_LIMITS.maxFileSize)
    return "파일은 1개에 10MB 이하만 올릴 수 있어요.";
  return null;
}
