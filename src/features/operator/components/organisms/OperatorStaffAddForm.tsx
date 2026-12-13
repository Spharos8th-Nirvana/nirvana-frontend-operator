"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { passwordRuleText } from "@/features/operator/profile/validate-profile";
import { addStaff, type StaffFormState } from "@/features/operator/temple-staff/actions";
import {
  validateStaffForm,
  type StaffFormErrors,
  type StaffFormValues,
} from "@/features/operator/temple-staff/staff-form";

const initialState: StaffFormState = { message: "" };

const fields: {
  name: keyof StaffFormValues;
  label: string;
  type: string;
  autoComplete: string;
  maxLength: number;
}[] = [
  { name: "name", label: "이름", type: "text", autoComplete: "off", maxLength: 100 },
  { name: "email", label: "로그인 이메일", type: "email", autoComplete: "off", maxLength: 255 },
  {
    name: "password",
    label: "초기 비밀번호",
    type: "password",
    autoComplete: "new-password",
    maxLength: 64,
  },
];

const inputClassName =
  "w-full rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

/** 직원 추가 폼. 추가한 직원은 수습으로 시작하고, 이 이메일과 초기 비밀번호로 운영자 화면에 로그인합니다 */
export function OperatorStaffAddForm() {
  const [state, action, pending] = useActionState(addStaff, initialState);
  const [clientErrors, setClientErrors] = useState<StaffFormErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const hasClientErrors = Object.values(clientErrors).some(Boolean);
  const errors = hasClientErrors ? clientErrors : (state.errors ?? {});

  // 서버가 틀렸다고 한 칸으로 포커스를 옮깁니다.
  useEffect(() => {
    const firstError = fields.find(({ name }) => state.errors?.[name]);
    if (firstError)
      formRef.current?.querySelector<HTMLInputElement>(`[name="${firstError.name}"]`)?.focus();
  }, [state]);

  // form action을 그대로 쓰면 React가 제출 뒤 칸을 모두 비웁니다.
  // 이메일만 겹쳤을 때 나머지를 다시 치지 않도록 직접 제출합니다. 성공하면 서버가 목록 화면으로 보냅니다.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const read = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;
    const nextErrors = validateStaffForm({
      email: read("email"),
      password: read("password"),
      name: read("name"),
    });
    setClientErrors(nextErrors);
    const firstError = fields.find(({ name }) => nextErrors[name]);
    if (firstError) {
      form.querySelector<HTMLInputElement>(`[name="${firstError.name}"]`)?.focus();
      return;
    }
    if (pending) return;
    const formData = new FormData(form);
    startTransition(() => action(formData));
  }

  return (
    <section
      aria-labelledby="staff-add-title"
      className="rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="staff-add-title" className="font-semibold text-zinc-900">
        직원 추가
      </h2>
      <p className="mt-1 text-sm break-keep text-zinc-600">
        추가한 직원은 수습으로 시작해요. 아래 이메일과 초기 비밀번호로 운영자 화면에 로그인해요.
      </p>
      <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
        {fields.map(({ name, label, type, autoComplete, maxLength }) => {
          const id = `staff-${name}`;
          const error = errors[name];
          return (
            <div key={name} className="space-y-2">
              <label htmlFor={id} className="block text-sm font-medium text-zinc-700">
                {label}
              </label>
              <input
                id={id}
                name={name}
                type={type}
                autoComplete={autoComplete}
                maxLength={maxLength}
                aria-invalid={Boolean(error)}
                aria-describedby={
                  [name === "password" ? "staff-password-rule" : "", error ? `${id}-error` : ""]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                onChange={() => setClientErrors((current) => ({ ...current, [name]: undefined }))}
                className={inputClassName}
              />
              {name === "password" && (
                <p id="staff-password-rule" className="text-xs break-keep text-zinc-500">
                  {passwordRuleText}
                </p>
              )}
              {error && (
                <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {state.message && !state.errors && !hasClientErrors && (
            <p role="alert" className="text-sm break-keep text-red-700">
              {state.message}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {pending ? "추가하는 중…" : "직원 추가"}
          </button>
        </div>
      </form>
    </section>
  );
}
