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

import type { Region } from "@/features/operator/api/operator-temple-api";
import {
  editTemple,
  registerTemple,
  type TempleFormState,
} from "@/features/operator/temple/actions";
import {
  TEMPLE_LIMITS,
  templeFieldNames,
  validateTempleEdit,
  validateTempleForm,
  type TempleFormErrors,
  type TempleFormValues,
} from "@/features/operator/temple/temple-form";

const initialState: TempleFormState = { message: "" };

const inputClassName =
  "w-full rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

type FieldProps = Readonly<{
  name: keyof TempleFormValues;
  label: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
    className: string;
  }) => ReactNode;
}>;

function Field({ name, label, error, optional, className, children }: FieldProps) {
  const id = `temple-${name}`;
  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <label htmlFor={id} className="block text-sm font-medium text-zinc-700">
        {label}
        {optional && <span className="ml-1 font-normal text-zinc-500">(선택)</span>}
      </label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? `${id}-error` : undefined,
        className: inputClassName,
      })}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm break-keep text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type OperatorTempleFormProps = {
  regions: Region[];
  /** 수정 화면: 지금 값. 없으면 새 사찰 등록 */
  initialValues?: TempleFormValues;
};

export function OperatorTempleForm({ regions, initialValues }: Readonly<OperatorTempleFormProps>) {
  const initial = initialValues;
  const [state, action, pending] = useActionState(
    initial ? editTemple : registerTemple,
    initialState,
  );
  const [clientErrors, setClientErrors] = useState<TempleFormErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const hasClientErrors = Object.values(clientErrors).some(Boolean);
  const errors = hasClientErrors ? clientErrors : (state.errors ?? {});

  // 서버가 틀렸다고 한 첫 칸으로 포커스를 옮깁니다.
  useEffect(() => {
    const first = templeFieldNames.find((name) => state.errors?.[name]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state]);

  // form action을 그대로 쓰면 React가 제출 뒤 칸을 비웁니다. 실패해도 입력이 남도록 직접 제출합니다.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = Object.fromEntries(
      templeFieldNames.map((name) => [name, String(formData.get(name) ?? "")]),
    ) as TempleFormValues;
    const nextErrors = initial ? validateTempleEdit(values, initial) : validateTempleForm(values);
    setClientErrors(nextErrors);
    const first = templeFieldNames.find((name) => nextErrors[name]);
    if (first) {
      form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    if (pending) return;
    startTransition(() => action(formData));
  }

  const clearError = (name: keyof TempleFormValues) => () =>
    setClientErrors((current) => ({ ...current, [name]: undefined }));

  return (
    <section
      aria-labelledby="temple-create-title"
      className="mt-6 rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="temple-create-title" className="font-semibold text-zinc-900">
        {initial ? "사찰 정보 수정" : "사찰 정보 입력"}
      </h2>
      <p className="mt-1 text-sm break-keep text-zinc-600">
        {initial
          ? "바꾼 항목만 저장돼요. 등록번호와 운영 상태는 여기서 바꿀 수 없어요."
          : "승인된 사업자 정보로 사찰을 등록해요. 사업자 등록번호는 승인된 값이 자동으로 연결돼요."}
      </p>
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="mt-5 grid gap-4 sm:grid-cols-2"
      >
        <Field name="name" label="사찰 이름" error={errors.name}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.name}
              type="text"
              maxLength={TEMPLE_LIMITS.name}
              onChange={clearError("name")}
            />
          )}
        </Field>
        <Field name="region" label="지역" error={errors.region}>
          {(props) => (
            <select {...props} defaultValue={initial?.region ?? ""} onChange={clearError("region")}>
              <option value="" disabled>
                지역 선택
              </option>
              {regions.map((region) => (
                <option key={region.code} value={region.code}>
                  {region.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field name="postalCode" label="우편번호" error={errors.postalCode}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.postalCode}
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={TEMPLE_LIMITS.postalCode}
              onChange={clearError("postalCode")}
            />
          )}
        </Field>
        <Field name="contactNumber" label="연락처" error={errors.contactNumber}>
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.contactNumber}
              type="tel"
              autoComplete="tel"
              placeholder="051-000-0000"
              maxLength={TEMPLE_LIMITS.contactNumber}
              onChange={clearError("contactNumber")}
            />
          )}
        </Field>
        <Field name="address" label="주소" error={errors.address} className="sm:col-span-2">
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.address}
              type="text"
              autoComplete="street-address"
              maxLength={TEMPLE_LIMITS.address}
              onChange={clearError("address")}
            />
          )}
        </Field>
        <Field
          name="addressDetail"
          label="상세 주소"
          optional
          error={errors.addressDetail}
          className="sm:col-span-2"
        >
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.addressDetail}
              type="text"
              maxLength={TEMPLE_LIMITS.addressDetail}
              onChange={clearError("addressDetail")}
            />
          )}
        </Field>
        <Field
          name="introduction"
          label="사찰 소개"
          optional
          error={errors.introduction}
          className="sm:col-span-2"
        >
          {(props) => (
            <textarea
              {...props}
              defaultValue={initial?.introduction}
              rows={4}
              maxLength={TEMPLE_LIMITS.text}
              onChange={clearError("introduction")}
            />
          )}
        </Field>
        <Field
          name="facilities"
          label="시설 (숙소 · 명상실 등)"
          optional
          error={errors.facilities}
          className="sm:col-span-2"
        >
          {(props) => (
            <textarea
              {...props}
              defaultValue={initial?.facilities}
              rows={3}
              maxLength={TEMPLE_LIMITS.text}
              onChange={clearError("facilities")}
            />
          )}
        </Field>
        <Field
          name="maxConcurrentCapacity"
          label="동시 수용 인원"
          optional={!initial?.maxConcurrentCapacity}
          error={errors.maxConcurrentCapacity}
        >
          {(props) => (
            <input
              {...props}
              defaultValue={initial?.maxConcurrentCapacity}
              type="text"
              inputMode="numeric"
              placeholder="예: 40"
              onChange={clearError("maxConcurrentCapacity")}
            />
          )}
        </Field>
        <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-2">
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
            {pending ? (initial ? "저장 중…" : "등록 중…") : initial ? "수정 저장" : "사찰 등록"}
          </button>
        </div>
      </form>
    </section>
  );
}
