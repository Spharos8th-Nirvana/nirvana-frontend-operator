"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  PROGRAM_LIMITS,
  programCategories,
  programFieldNames,
  validateProgramEdit,
  validateProgramForm,
  type ProgramFormErrors,
  type ProgramFormValues,
} from "@/features/operator/program/program-form";
import { registerProgram, type ProgramFormState } from "@/features/operator/program/actions";

const initialState: ProgramFormState = { message: "" };

const labels: Record<keyof ProgramFormValues, string> = {
  name: "프로그램 이름",
  category: "프로그램 유형",
  adultPrice: "성인 가격",
  youthPrice: "청소년 가격",
  rules: "참가 규칙",
  description: "상세 소개",
  nights: "숙박 일수",
  dietType: "식단 정보",
  languageSupport: "외국어 지원",
  intensity: "활동 강도",
  startDate: "시작일",
  endDate: "종료일",
  summary: "한 줄 소개",
  preparation: "준비물",
  contactEmail: "문의 이메일",
};

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

type FieldProps = {
  name: keyof ProgramFormValues;
  error?: string;
  optional?: boolean;
  children: (props: {
    id: string;
    name: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
};

function Field({ name, error, optional, children }: FieldProps) {
  const id = `program-${name}`;

  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-700">
        {labels[name]}
        {optional && <span className="ml-1 font-normal text-zinc-500">(선택)</span>}
      </label>

      {children({
        id,
        name,
        className: inputClassName,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? `${id}-error` : undefined,
      })}

      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm break-keep text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type ProgramFormAction = (state: ProgramFormState, formData: FormData) => Promise<ProgramFormState>;

type OperatorProgramFormProps = {
  /** 수정 화면: 서버 액션(프로그램 번호를 묶은 것)과 지금 값. 없으면 새 프로그램 등록 */
  edit?: { action: ProgramFormAction; initialValues: ProgramFormValues };
};

export function OperatorProgramForm({ edit }: Readonly<OperatorProgramFormProps>) {
  const [state, action, pending] = useActionState(edit?.action ?? registerProgram, initialState);
  const initial = edit?.initialValues;
  const validate = (values: ProgramFormValues) =>
    initial ? validateProgramEdit(values, initial) : validateProgramForm(values);
  const [clientErrors, setClientErrors] = useState<ProgramFormErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  const hasClientErrors = Object.values(clientErrors).some(Boolean);
  const errors = hasClientErrors ? clientErrors : (state.errors ?? {});

  useEffect(() => {
    const firstInvalidField = programFieldNames.find((name) => state.errors?.[name]);

    if (firstInvalidField) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalidField}"]`)?.focus();
    }
  }, [state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = Object.fromEntries(
      programFieldNames.map((name) => [name, String(formData.get(name) ?? "")]),
    ) as ProgramFormValues;

    const nextErrors = validate(values);
    setClientErrors(nextErrors);

    const firstInvalidField = programFieldNames.find((name) => nextErrors[name]);

    if (firstInvalidField) {
      form.querySelector<HTMLElement>(`[name="${firstInvalidField}"]`)?.focus();
      return;
    }

    if (!pending) {
      startTransition(() => action(formData));
    }
  }

  const clearError = (name: keyof ProgramFormValues) => () => {
    setClientErrors((current) => ({ ...current, [name]: undefined }));
  };

  return (
    <section
      aria-labelledby="program-create-title"
      className="mt-8 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6"
    >
      <h2 id="program-create-title" className="text-lg font-semibold text-zinc-900">
        {initial ? "프로그램 정보 수정" : "새 프로그램 등록"}
      </h2>
      <p className="mt-1 text-sm break-keep text-zinc-600">
        {initial
          ? "바꾼 항목만 저장돼요. 판매 상태는 그대로예요."
          : "프로그램은 준비 중 상태로 저장돼요. 프로그램 정보를 입력해 주세요."}
      </p>

      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="mt-5 grid min-w-0 gap-4 sm:grid-cols-2"
      >
        <Field name="name" error={errors.name}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.name}
              required
              maxLength={PROGRAM_LIMITS.name}
              onChange={clearError("name")}
            />
          )}
        </Field>

        <Field name="category" error={errors.category}>
          {(props) => (
            <select
              {...props}
              required
              defaultValue={initial?.category ?? ""}
              onChange={clearError("category")}
            >
              <option value="" disabled>
                유형 선택
              </option>
              {programCategories.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field name="adultPrice" error={errors.adultPrice}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.adultPrice}
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              required
              onChange={clearError("adultPrice")}
            />
          )}
        </Field>

        <Field name="youthPrice" error={errors.youthPrice}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.youthPrice}
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              required
              onChange={clearError("youthPrice")}
            />
          )}
        </Field>

        <Field name="nights" optional={!initial} error={errors.nights}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.nights}
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              onChange={clearError("nights")}
            />
          )}
        </Field>

        <Field name="dietType" optional error={errors.dietType}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.dietType}
              maxLength={PROGRAM_LIMITS.dietType}
              onChange={clearError("dietType")}
            />
          )}
        </Field>

        <Field name="languageSupport" optional>
          {(props) => (
            <select {...props} defaultValue={initial?.languageSupport ?? ""}>
              {/* 수정할 때 이미 고른 값은 "선택 안 함"으로 되돌릴 수 없어요 */}
              {!initial?.languageSupport && <option value="">지원 여부 선택 안 함</option>}
              <option value="true">외국어 지원 가능</option>
              <option value="false">외국어 지원 없음</option>
            </select>
          )}
        </Field>

        <Field name="intensity" optional error={errors.intensity}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.intensity}
              maxLength={PROGRAM_LIMITS.intensity}
              placeholder="예: 하"
              onChange={clearError("intensity")}
            />
          )}
        </Field>

        <Field name="startDate" optional={!initial?.startDate} error={errors.startDate}>
          {(props) => (
            <input
              {...props}
              type="date"
              defaultValue={initial?.startDate}
              onChange={clearError("startDate")}
            />
          )}
        </Field>

        <Field name="endDate" optional error={errors.endDate}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.endDate}
              type="date"
              onChange={clearError("endDate")}
            />
          )}
        </Field>

        <Field name="summary" optional error={errors.summary}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.summary}
              maxLength={PROGRAM_LIMITS.summary}
              onChange={clearError("summary")}
            />
          )}
        </Field>

        <Field name="contactEmail" optional error={errors.contactEmail}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.contactEmail}
              type="email"
              autoComplete="email"
              maxLength={PROGRAM_LIMITS.contactEmail}
              onChange={clearError("contactEmail")}
            />
          )}
        </Field>

        <Field name="description" optional error={errors.description}>
          {(props) => (
            <textarea
              {...props}
              defaultValue={initial?.description}
              rows={4}
              maxLength={PROGRAM_LIMITS.text}
              onChange={clearError("description")}
            />
          )}
        </Field>

        <Field name="preparation" optional error={errors.preparation}>
          {(props) => (
            <textarea
              {...props}
              defaultValue={initial?.preparation}
              rows={3}
              maxLength={PROGRAM_LIMITS.text}
              onChange={clearError("preparation")}
            />
          )}
        </Field>

        <Field name="rules" error={errors.rules}>
          {(props) => (
            <textarea
              {...props}
              defaultValue={initial?.rules}
              required
              rows={4}
              maxLength={PROGRAM_LIMITS.text}
              onChange={clearError("rules")}
            />
          )}
        </Field>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-3 sm:col-span-2">
          {state.message && !state.errors && !hasClientErrors && (
            <p role="alert" className="text-sm break-keep text-red-700">
              {state.message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {pending
              ? initial
                ? "저장 중…"
                : "등록 중…"
              : initial
                ? "수정 저장"
                : "프로그램 등록"}
          </button>
        </div>
      </form>
    </section>
  );
}
