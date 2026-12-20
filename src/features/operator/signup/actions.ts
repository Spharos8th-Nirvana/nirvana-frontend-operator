"use server";

/**
 * 운영자 가입: 이메일 인증 → 증빙 업로드 주소 받기 → 가입 신청
 * 가입 전이라 로그인 확인이 없으므로, 인증을 마친 브라우저(가입 진행 쿠키)에만 업로드 주소를 줍니다.
 * 증빙은 이번 가입에서 발급한 파일만, S3에 실제로 올라간 것을 확인한 뒤 신청에 넣습니다.
 */
import { redirect } from "next/navigation";

import {
  createDocumentPresignedUrl,
  documentStorageKey,
  findStoredObject,
} from "@/features/operator/api/s3-presigned-url";
import {
  sendOperatorSignupCode,
  submitOwnerSignup,
  verifyOperatorSignupCode,
  type OwnerSignupDocument,
} from "@/features/operator/api/operator-signup-api";
import { isOperatorSessionConfigured } from "@/features/operator/auth/session-token";

import {
  clearSignupDraft,
  createSignupDraft,
  readSignupDraft,
  saveSignupDraft,
  saveSignupStatusTicket,
} from "./signup-cookie";
import {
  DOCUMENT_LIMITS,
  checkDocumentFile,
  documentExtensionByMimeType,
  isDocumentMimeType,
  isRegistrationType,
  validateSignupAccount,
  validateSignupBusiness,
  validateSignupCode,
  validateSignupEmail,
  type DocumentFileMetadata,
  type SignupAccountValues,
  type SignupBusinessValues,
  type SignupFieldErrors,
  type SignupFieldName,
} from "./signup-rules";

// 한 번 인증한 가입에서 발급할 수 있는 업로드 주소 수 (지우고 다시 올리는 경우 포함)
const MAX_ISSUED_DOCUMENTS = 10;

const messages = {
  unavailable: "지금은 처리할 수 없어요. 잠시 후 다시 시도해 주세요.",
  expired: "이메일 인증 시간이 지났어요. 이메일 인증부터 다시 진행해 주세요.",
  emailUsed: "이미 가입된 이메일이에요. 로그인하거나 다른 이메일을 입력해 주세요.",
  tooSoon: "잠시 후 인증번호를 다시 요청해 주세요.",
  invalidCode: "인증번호가 맞지 않거나 만료됐어요. 다시 확인해 주세요.",
  tooManyUploads: "파일을 너무 많이 올렸어요. 이메일 인증부터 다시 진행해 주세요.",
  documentMissing: "올린 증빙 파일을 확인하지 못했어요. 파일을 지우고 다시 올려 주세요.",
  documentCount: `증빙 파일을 ${DOCUMENT_LIMITS.minCount}~${DOCUMENT_LIMITS.maxCount}개 올려 주세요.`,
  terms: "필수 약관에 모두 동의해 주세요.",
  invalid: "입력한 내용을 확인해 주세요.",
} as const;

export type SignupStepResult = { ok: true } | { ok: false; message: string; expired?: boolean };

export async function sendSignupCodeAction(email: unknown): Promise<SignupStepResult> {
  if (typeof email !== "string" || validateSignupEmail(email)) {
    return { ok: false, message: "올바른 이메일 주소를 입력해 주세요." };
  }
  const result = await sendOperatorSignupCode(email.trim());
  if (result.kind === "sent") return { ok: true };
  if (result.kind === "email-used") return { ok: false, message: messages.emailUsed };
  if (result.kind === "too-soon") return { ok: false, message: messages.tooSoon };
  if (result.kind === "invalid")
    return { ok: false, message: "올바른 이메일 주소를 입력해 주세요." };
  return { ok: false, message: messages.unavailable };
}

export async function verifySignupCodeAction(
  email: unknown,
  code: unknown,
): Promise<SignupStepResult> {
  if (
    typeof email !== "string" ||
    validateSignupEmail(email) ||
    typeof code !== "string" ||
    validateSignupCode(code)
  ) {
    return { ok: false, message: messages.invalidCode };
  }
  if (!isOperatorSessionConfigured()) {
    console.warn("[operator-signup] cookie-key-unavailable");
    return { ok: false, message: messages.unavailable };
  }

  const normalizedEmail = email.trim();
  const result = await verifyOperatorSignupCode(normalizedEmail, code.trim());
  if (result.kind === "invalid-code") return { ok: false, message: messages.invalidCode };
  if (result.kind !== "verified") return { ok: false, message: messages.unavailable };

  const saved = await saveSignupDraft(createSignupDraft(normalizedEmail, result.verificationToken));
  return saved ? { ok: true } : { ok: false, message: messages.unavailable };
}

/** 인증을 처음부터 다시 할 때 (이메일 바꾸기) */
export async function restartSignupAction() {
  await clearSignupDraft();
}

export type PrepareDocumentResult =
  | { ok: true; uploadUrl: string; mediaUuid: string }
  | { ok: false; message: string; expired?: boolean };

const isMetadata = (value: unknown): value is DocumentFileMetadata =>
  Boolean(value) &&
  typeof value === "object" &&
  typeof (value as DocumentFileMetadata).originalFileName === "string" &&
  typeof (value as DocumentFileMetadata).mimeType === "string" &&
  typeof (value as DocumentFileMetadata).fileSize === "number";

export async function prepareSignupDocumentAction(
  metadata: unknown,
): Promise<PrepareDocumentResult> {
  const draft = await readSignupDraft();
  if (!draft) return { ok: false, message: messages.expired, expired: true };
  if (!isMetadata(metadata)) return { ok: false, message: messages.invalid };
  const problem = checkDocumentFile(metadata);
  if (problem || !isDocumentMimeType(metadata.mimeType)) {
    return { ok: false, message: problem ?? messages.invalid };
  }
  if (draft.documents.length >= MAX_ISSUED_DOCUMENTS) {
    return { ok: false, message: messages.tooManyUploads };
  }

  const mediaUuid = crypto.randomUUID();
  try {
    const { uploadUrl } = await createDocumentPresignedUrl(
      mediaUuid,
      metadata.mimeType,
      metadata.fileSize,
    );
    const extension = documentExtensionByMimeType[metadata.mimeType];
    const saved = await saveSignupDraft({
      ...draft,
      documents: [...draft.documents, { mediaUuid, extension }],
    });
    if (!saved) return { ok: false, message: messages.unavailable };
    return { ok: true, uploadUrl, mediaUuid };
  } catch {
    console.warn("[operator-signup] presign-failed");
    return { ok: false, message: messages.unavailable };
  }
}

export type SignupDocumentInput = DocumentFileMetadata & { mediaUuid: string };

export type SignupSubmitInput = SignupAccountValues &
  SignupBusinessValues & { termsAgreed: boolean; documents: SignupDocumentInput[] };

export type SignupSubmitResult = {
  message: string;
  fieldErrors?: SignupFieldErrors;
  expired?: boolean;
  documentsInvalid?: boolean;
};

const fieldNames: SignupFieldName[] = [
  "name",
  "password",
  "passwordConfirmation",
  "registrationType",
  "registrationNumber",
  "businessName",
  "representativeName",
  "openingDate",
];

const isText = (value: unknown): value is string => typeof value === "string";

function readInput(input: unknown): SignupSubmitInput | null {
  if (!input || typeof input !== "object") return null;
  const value = input as Record<string, unknown>;
  const texts = [
    value.name,
    value.password,
    value.passwordConfirmation,
    value.registrationType,
    value.registrationNumber,
    value.businessName,
    value.representativeName,
    value.openingDate,
  ];
  if (!texts.every(isText) || typeof value.termsAgreed !== "boolean") return null;
  if (!Array.isArray(value.documents)) return null;
  const documents = value.documents.filter(
    (document): document is SignupDocumentInput =>
      isMetadata(document) && typeof (document as SignupDocumentInput).mediaUuid === "string",
  );
  if (documents.length !== value.documents.length) return null;
  return { ...(value as unknown as SignupSubmitInput), documents };
}

/** S3에 올라간 파일이 화면이 알려 준 형식·크기와 같은지 확인 */
async function verifyDocuments(
  documents: SignupDocumentInput[],
  issued: Set<string>,
): Promise<OwnerSignupDocument[] | null> {
  const checked: OwnerSignupDocument[] = [];
  for (const document of documents) {
    if (checkDocumentFile(document) || !isDocumentMimeType(document.mimeType)) return null;
    const storageKey = documentStorageKey(document.mediaUuid, document.mimeType);
    if (!issued.has(storageKey)) return null;
    const stored = await findStoredObject(storageKey);
    if (
      !stored ||
      stored.contentLength !== document.fileSize ||
      stored.contentType !== document.mimeType
    ) {
      return null;
    }
    checked.push({
      mediaUuid: document.mediaUuid,
      storageKey,
      originalFileName: document.originalFileName.trim(),
      mimeType: document.mimeType,
      fileSize: document.fileSize,
    });
  }
  return checked;
}

export async function submitSignupAction(input: unknown): Promise<SignupSubmitResult> {
  const draft = await readSignupDraft();
  if (!draft) return { message: messages.expired, expired: true };

  const values = readInput(input);
  if (!values) return { message: messages.invalid };

  const fieldErrors = { ...validateSignupAccount(values), ...validateSignupBusiness(values) };
  if (!values.termsAgreed) fieldErrors.terms = messages.terms;
  if (Object.keys(fieldErrors).length > 0) return { message: messages.invalid, fieldErrors };

  const uniqueDocuments = new Set(values.documents.map((document) => document.mediaUuid));
  if (
    values.documents.length < DOCUMENT_LIMITS.minCount ||
    values.documents.length > DOCUMENT_LIMITS.maxCount ||
    uniqueDocuments.size !== values.documents.length
  ) {
    return { message: messages.documentCount, documentsInvalid: true };
  }

  const issued = new Set(
    draft.documents.map((document) => `documents/${document.mediaUuid}.${document.extension}`),
  );
  let documents: OwnerSignupDocument[] | null;
  try {
    documents = await verifyDocuments(values.documents, issued);
  } catch {
    console.warn("[operator-signup] document-check-failed");
    return { message: messages.unavailable };
  }
  if (!documents) return { message: messages.documentMissing, documentsInvalid: true };
  if (!isRegistrationType(values.registrationType)) return { message: messages.invalid };

  const result = await submitOwnerSignup({
    email: draft.email,
    verificationToken: draft.verificationToken,
    password: values.password,
    passwordConfirmation: values.passwordConfirmation,
    name: values.name.trim(),
    requiredTermsAgreed: true,
    registrationType: values.registrationType,
    registrationNumber: values.registrationNumber.trim(),
    businessName: values.businessName.trim(),
    representativeName: values.representativeName.trim(),
    openingDate: values.openingDate,
    documents,
  });

  if (result.kind === "expired") {
    await clearSignupDraft();
    return { message: messages.expired, expired: true };
  }
  if (result.kind === "email-used") {
    await clearSignupDraft();
    return { message: messages.emailUsed, expired: true };
  }
  if (result.kind === "invalid") {
    const serverErrors: SignupFieldErrors = {};
    for (const { field, reason } of result.fieldErrors) {
      if (fieldNames.includes(field as SignupFieldName)) {
        serverErrors[field as SignupFieldName] = reason;
      }
    }
    const documentsInvalid = result.fieldErrors.some(({ field }) => field.startsWith("documents"));
    return { message: messages.invalid, fieldErrors: serverErrors, documentsInvalid };
  }
  if (result.kind !== "submitted") return { message: messages.unavailable };

  await clearSignupDraft();
  await saveSignupStatusTicket({
    applicationUuid: result.applicationUuid,
    statusToken: result.statusToken,
  });
  redirect("/signup/complete");
}
