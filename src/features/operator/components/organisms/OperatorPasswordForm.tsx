"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  updateOperatorPassword,
  type PasswordFormState,
} from "@/features/operator/profile/actions";
import {
  passwordRuleText,
  validatePasswordChange,
  type PasswordChangeErrors,
  type PasswordChangeValues,
} from "@/features/operator/profile/validate-profile";

const initialState: PasswordFormState = { status: "idle", message: "" };

const fields: { name: keyof PasswordChangeValues; label: string; autoComplete: string }[] = [
  { name: "currentPassword", label: "지금 비밀번호", autoComplete: "current-password" },
  { name: "newPassword", label: "새 비밀번호", autoComplete: "new-password" },
  { name: "newPasswordConfirmation", label: "새 비밀번호 확인", autoComplete: "new-password" },
];

const inputClassName =
  "w-full rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

export function OperatorPasswordForm() {
  const [state, action, pending] = useActionState(updateOperatorPassword, initialState);
  const [clientErrors, setClientErrors] = useState<PasswordChangeErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const hasClientErrors = Object.values(clientErrors).some(Boolean);
  const errors = hasClientErrors ? clientErrors : (state.errors ?? {});

  // 성공하면 칸을 비우고, 서버가 틀렸다고 한 칸으로 포커스를 옮깁니다.
  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
    const firstError = fields.find(({ name }) => state.errors?.[name]);
    if (firstError)
      formRef.current?.querySelector<HTMLInputElement>(`[name="${firstError.name}"]`)?.focus();
  }, [state]);

  // form action을 그대로 쓰면 React가 제출 뒤 칸을 모두 비웁니다.
  // 지금 비밀번호만 틀렸을 때 새 비밀번호를 다시 치지 않도록 직접 제출하고, 성공했을 때만 비웁니다.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const read = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;
    const nextErrors = validatePasswordChange({
      currentPassword: read("currentPassword"),
      newPassword: read("newPassword"),
      newPasswordConfirmation: read("newPasswordConfirmation"),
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
      aria-labelledby="profile-password-title"
      className="rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="profile-password-title" className="font-semibold text-zinc-900">
        비밀번호 변경
      </h2>
      <p id="profile-password-rule" className="mt-1 text-sm break-keep text-zinc-600">
        {passwordRuleText}
      </p>
      <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
        {fields.map(({ name, label, autoComplete }) => {
          const id = `profile-${name}`;
          const error = errors[name];
          return (
            <div key={name} className="space-y-2">
              <label htmlFor={id} className="block text-sm font-medium text-zinc-700">
                {label}
              </label>
              <input
                id={id}
                name={name}
                type="password"
                autoComplete={autoComplete}
                maxLength={128}
                aria-invalid={Boolean(error)}
                aria-describedby={
                  [
                    name === "newPassword" ? "profile-password-rule" : "",
                    error ? `${id}-error` : "",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                onChange={() => setClientErrors((current) => ({ ...current, [name]: undefined }))}
                className={inputClassName}
              />
              {error && (
                <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>
          );
        })}
        <div className="flex items-center justify-end gap-3">
          {state.message && !state.errors && !hasClientErrors && (
            <p
              role={state.status === "error" ? "alert" : "status"}
              className={
                state.status === "error"
                  ? "text-sm break-keep text-red-700"
                  : "text-sm break-keep text-emerald-800"
              }
            >
              {state.message}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {pending ? "변경 중…" : "변경"}
          </button>
        </div>
      </form>
    </section>
  );
}
