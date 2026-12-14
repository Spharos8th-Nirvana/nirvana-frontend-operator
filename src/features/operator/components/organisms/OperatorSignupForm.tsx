"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";

import { passwordRuleText } from "@/features/operator/profile/validate-profile";
import { restartSignupAction, submitSignupAction } from "@/features/operator/signup/actions";
import {
  DOCUMENT_LIMITS,
  registrationTypes,
  todayInKorea,
  validateSignupAccount,
  validateSignupBusiness,
  type SignupAccountValues,
  type SignupBusinessValues,
  type SignupFieldErrors,
  type SignupFieldName,
} from "@/features/operator/signup/signup-rules";
import { operatorSignupTerms } from "@/features/operator/signup/signup-terms";

import { OperatorSignupDocumentField, type SignupDocument } from "./OperatorSignupDocumentField";
import { OperatorSignupEmailStep } from "./OperatorSignupEmailStep";
import {
  signupInputClassName,
  signupPrimaryButtonClassName,
  signupSecondaryButtonClassName,
} from "./operator-signup-styles";

type Step = "email" | "account" | "business";

const steps: { id: Step; label: string }[] = [
  { id: "email", label: "이메일 인증" },
  { id: "account", label: "계정 정보" },
  { id: "business", label: "사업자 정보" },
];

const emptyAccount: SignupAccountValues = { name: "", password: "", passwordConfirmation: "" };
const emptyBusiness: SignupBusinessValues = {
  registrationType: "BUSINESS",
  registrationNumber: "",
  businessName: "",
  representativeName: "",
  openingDate: "",
};

const accountFields: {
  name: keyof SignupAccountValues;
  label: string;
  type: string;
  autoComplete: string;
  maxLength: number;
}[] = [
  { name: "name", label: "이름", type: "text", autoComplete: "name", maxLength: 100 },
  {
    name: "password",
    label: "비밀번호",
    type: "password",
    autoComplete: "new-password",
    maxLength: 64,
  },
  {
    name: "passwordConfirmation",
    label: "비밀번호 확인",
    type: "password",
    autoComplete: "new-password",
    maxLength: 64,
  },
];

const businessTextFields: {
  name: "registrationNumber" | "businessName" | "representativeName";
  label: string;
  maxLength: number;
  inputMode?: "numeric";
  placeholder?: string;
}[] = [
  {
    name: "registrationNumber",
    label: "등록번호",
    maxLength: 10,
    inputMode: "numeric",
    placeholder: "하이픈 없이 숫자 10자리",
  },
  { name: "businessName", label: "상호(단체명)", maxLength: 150 },
  { name: "representativeName", label: "대표자명", maxLength: 100 },
];

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-red-700">
      {message}
    </p>
  );
}

/** 운영자 가입 3단계: 이메일 인증 → 계정 정보·약관 → 사업자 정보·증빙 */
export function OperatorSignupForm() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [emailNotice, setEmailNotice] = useState("");
  const [account, setAccount] = useState(emptyAccount);
  const [agreedTerms, setAgreedTerms] = useState<string[]>([]);
  const [business, setBusiness] = useState(emptyBusiness);
  const [documents, setDocuments] = useState<SignupDocument[]>([]);
  const [errors, setErrors] = useState<SignupFieldErrors>({});
  const [documentsError, setDocumentsError] = useState<string>();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const termsAgreed = operatorSignupTerms.every((term) => agreedTerms.includes(term.id));
  const currentIndex = steps.findIndex((item) => item.id === step);

  function moveTo(next: Step) {
    setStep(next);
    setMessage("");
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function backToEmail(notice: string) {
    setEmailNotice(notice);
    setDocuments([]);
    moveTo("email");
  }

  function focusFirstError(fieldErrors: SignupFieldErrors) {
    const first = Object.keys(fieldErrors)[0] as SignupFieldName | undefined;
    if (!first) return;
    const id = first === "terms" ? "signup-terms-all" : `signup-${first}`;
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  function handleAccountNext(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fieldErrors = validateSignupAccount(account);
    if (!termsAgreed) fieldErrors.terms = "필수 약관에 모두 동의해 주세요.";
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      focusFirstError(fieldErrors);
      return;
    }
    moveTo("business");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fieldErrors = validateSignupBusiness(business);
    setErrors(fieldErrors);
    const uploaded = documents.filter((document) => document.state === "done");
    const uploading = documents.some((document) => document.state === "uploading");
    const documentError = uploading
      ? "파일을 올리는 중이에요. 끝난 뒤 신청해 주세요."
      : uploaded.length < DOCUMENT_LIMITS.minCount
        ? "증빙 서류를 1개 이상 올려 주세요."
        : undefined;
    setDocumentsError(documentError);
    if (Object.keys(fieldErrors).length > 0) {
      focusFirstError(fieldErrors);
      return;
    }
    if (documentError) return;

    setMessage("");
    startTransition(async () => {
      const result = await submitSignupAction({
        ...account,
        ...business,
        termsAgreed,
        documents: uploaded.map((document) => ({
          mediaUuid: document.mediaUuid ?? "",
          originalFileName: document.originalFileName,
          mimeType: document.mimeType,
          fileSize: document.fileSize,
        })),
      });
      // 성공하면 서버가 접수 완료 화면으로 보냅니다.
      if (result.expired) {
        backToEmail(result.message);
        return;
      }
      const fieldResult = result.fieldErrors ?? {};
      setErrors(fieldResult);
      if (result.documentsInvalid) setDocumentsError(result.message);
      const accountError = (["name", "password", "passwordConfirmation"] as const).some(
        (field) => fieldResult[field],
      );
      if (accountError) {
        moveTo("account");
        focusFirstError(fieldResult);
        return;
      }
      setMessage(result.message);
      focusFirstError(fieldResult);
    });
  }

  return (
    <div className="mt-6">
      <ol className="flex gap-2 text-xs" aria-label="가입 단계">
        {steps.map((item, index) => (
          <li
            key={item.id}
            aria-current={item.id === step ? "step" : undefined}
            className={`flex-1 border-t-2 pt-2 ${
              index <= currentIndex
                ? "border-emerald-800 font-semibold text-emerald-900"
                : "border-zinc-200 text-zinc-500"
            }`}
          >
            {index + 1}. {item.label}
          </li>
        ))}
      </ol>

      <h2 ref={headingRef} tabIndex={-1} className="mt-6 text-lg font-bold focus:outline-none">
        {steps[currentIndex].label}
      </h2>

      {step === "email" && (
        <div className="mt-4">
          <OperatorSignupEmailStep
            initialEmail={email}
            notice={emailNotice}
            onVerified={(verified) => {
              setEmail(verified);
              setEmailNotice("");
              moveTo("account");
            }}
          />
        </div>
      )}

      {step === "account" && (
        <form noValidate onSubmit={handleAccountNext} className="mt-4 space-y-5">
          <p className="text-sm text-zinc-600">
            인증한 이메일: <span className="font-medium text-zinc-900">{email}</span>{" "}
            <button
              type="button"
              onClick={async () => {
                await restartSignupAction();
                backToEmail("");
              }}
              className="ml-1 underline underline-offset-2 hover:text-emerald-800"
            >
              바꾸기
            </button>
          </p>

          {accountFields.map((field) => (
            <div key={field.name} className="space-y-2">
              <label htmlFor={`signup-${field.name}`} className="block text-sm font-medium">
                {field.label}
              </label>
              <input
                id={`signup-${field.name}`}
                type={field.type}
                autoComplete={field.autoComplete}
                maxLength={field.maxLength}
                value={account[field.name]}
                onChange={(event) =>
                  setAccount((previous) => ({ ...previous, [field.name]: event.target.value }))
                }
                aria-invalid={Boolean(errors[field.name])}
                aria-describedby={
                  [
                    field.name === "password" ? "signup-password-rule" : "",
                    errors[field.name] ? `signup-${field.name}-error` : "",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                className={signupInputClassName}
              />
              {field.name === "password" && (
                <p id="signup-password-rule" className="text-xs text-zinc-500">
                  {passwordRuleText}
                </p>
              )}
              <FieldError id={`signup-${field.name}-error`} message={errors[field.name]} />
            </div>
          ))}

          <fieldset className="rounded-md border border-zinc-200">
            <legend className="sr-only">필수 약관 동의</legend>
            <label className="flex items-center gap-3 px-4 py-3 font-semibold">
              <input
                id="signup-terms-all"
                type="checkbox"
                checked={termsAgreed}
                onChange={(event) =>
                  setAgreedTerms(
                    event.target.checked ? operatorSignupTerms.map((term) => term.id) : [],
                  )
                }
                aria-invalid={Boolean(errors.terms)}
                aria-describedby={errors.terms ? "signup-terms-error" : undefined}
                className="size-4 accent-emerald-800"
              />
              필수 약관에 모두 동의합니다
            </label>
            {operatorSignupTerms.map((term) => (
              <div key={term.id} className="border-t border-zinc-200">
                <label className="flex items-center gap-3 px-4 py-3 text-sm">
                  <input
                    type="checkbox"
                    checked={agreedTerms.includes(term.id)}
                    onChange={(event) =>
                      setAgreedTerms((previous) =>
                        event.target.checked
                          ? [...previous, term.id]
                          : previous.filter((id) => id !== term.id),
                      )
                    }
                    className="size-4 accent-emerald-800"
                  />
                  <span>
                    <span className="text-emerald-800">[필수]</span> {term.title}
                  </span>
                </label>
                <details className="px-4 pb-3 text-xs text-zinc-600">
                  <summary className="cursor-pointer underline-offset-2 hover:underline">
                    내용 보기
                  </summary>
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label={`${term.title} 내용`}
                    className="mt-2 max-h-56 overflow-y-auto rounded bg-zinc-50 p-3 leading-6 whitespace-pre-line focus-visible:outline-2 focus-visible:outline-emerald-800"
                  >
                    {term.content}
                  </div>
                </details>
              </div>
            ))}
          </fieldset>
          <FieldError id="signup-terms-error" message={errors.terms} />

          <button type="submit" className={signupPrimaryButtonClassName}>
            다음
          </button>
        </form>
      )}

      {step === "business" && (
        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-5">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">등록 구분</legend>
            <div className="flex gap-2">
              {registrationTypes.map((type) => (
                <label
                  key={type.value}
                  className="flex flex-1 cursor-pointer items-center gap-2 rounded-md border border-zinc-300 px-3 py-3 text-sm has-checked:border-emerald-800 has-checked:bg-emerald-50"
                >
                  <input
                    id={type.value === "BUSINESS" ? "signup-registrationType" : undefined}
                    type="radio"
                    name="registrationType"
                    value={type.value}
                    checked={business.registrationType === type.value}
                    onChange={() =>
                      setBusiness((previous) => ({ ...previous, registrationType: type.value }))
                    }
                    className="accent-emerald-800"
                  />
                  {type.label}
                </label>
              ))}
            </div>
            <FieldError id="signup-registrationType-error" message={errors.registrationType} />
          </fieldset>

          {businessTextFields.map((field) => (
            <div key={field.name} className="space-y-2">
              <label htmlFor={`signup-${field.name}`} className="block text-sm font-medium">
                {field.label}
              </label>
              <input
                id={`signup-${field.name}`}
                type="text"
                inputMode={field.inputMode}
                maxLength={field.maxLength}
                placeholder={field.placeholder}
                value={business[field.name]}
                onChange={(event) => {
                  const value =
                    field.name === "registrationNumber"
                      ? event.target.value.replace(/\D/g, "")
                      : event.target.value;
                  setBusiness((previous) => ({ ...previous, [field.name]: value }));
                }}
                aria-invalid={Boolean(errors[field.name])}
                aria-describedby={errors[field.name] ? `signup-${field.name}-error` : undefined}
                className={`${signupInputClassName} ${
                  field.name === "registrationNumber" ? "tabular-nums" : ""
                }`}
              />
              <FieldError id={`signup-${field.name}-error`} message={errors[field.name]} />
            </div>
          ))}

          <div className="space-y-2">
            <label htmlFor="signup-openingDate" className="block text-sm font-medium">
              개업일
            </label>
            <input
              id="signup-openingDate"
              type="date"
              max={todayInKorea()}
              value={business.openingDate}
              onChange={(event) =>
                setBusiness((previous) => ({ ...previous, openingDate: event.target.value }))
              }
              aria-invalid={Boolean(errors.openingDate)}
              aria-describedby={errors.openingDate ? "signup-openingDate-error" : undefined}
              className={signupInputClassName}
            />
            <FieldError id="signup-openingDate-error" message={errors.openingDate} />
          </div>

          <OperatorSignupDocumentField
            documents={documents}
            onChange={(update) => {
              setDocuments(update);
              setDocumentsError(undefined);
            }}
            onExpired={backToEmail}
            error={documentsError}
          />

          <p className="rounded-md bg-zinc-50 px-3 py-2 text-sm text-zinc-600">
            신청 후 관리자가 사업자 정보와 증빙을 심사해요. 승인되면 로그인할 수 있어요.
          </p>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => moveTo("account")}
              className={signupSecondaryButtonClassName}
            >
              이전
            </button>
            <button type="submit" disabled={pending} className={signupPrimaryButtonClassName}>
              {pending ? "신청하는 중…" : "가입 신청"}
            </button>
          </div>
          {message && (
            <p role="alert" className="text-sm text-red-700">
              {message}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
