"use client";

import { useActionState, useState, type FormEvent } from "react";

import { loginOperator } from "@/features/operator/auth/actions";

const inputClassName =
  "w-full rounded-md border border-zinc-400 bg-white px-3 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

export function OperatorLoginForm() {
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [message, action, pending] = useActionState(loginOperator, "");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const emailInput = form.elements.namedItem("email") as HTMLInputElement;
    const passwordInput = form.elements.namedItem("password") as HTMLInputElement;
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const emailError = !email
      ? "이메일을 입력해 주세요."
      : emailInput.validity.typeMismatch || email.length > 255
        ? "올바른 이메일 주소를 입력해 주세요."
        : undefined;
    const passwordError = !password.trim()
      ? "비밀번호를 입력해 주세요."
      : password.length > 128
        ? "비밀번호는 128자 이하로 입력해 주세요."
        : undefined;

    setErrors({ email: emailError, password: passwordError });
    if (emailError || passwordError || pending) event.preventDefault();
    if (emailError) emailInput.focus();
    else if (passwordError) passwordInput.focus();
  }

  return (
    <form action={action} noValidate onSubmit={handleSubmit} className="mt-7 space-y-5">
      <div className="space-y-2">
        <label htmlFor="operator-email" className="block text-sm font-medium">
          이메일
        </label>
        <input
          id="operator-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={255}
          placeholder="operator@example.com"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "operator-email-error" : undefined}
          className={inputClassName}
        />
        {errors.email && (
          <p id="operator-email-error" role="alert" className="text-sm text-red-700">
            {errors.email}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <label htmlFor="operator-password" className="block text-sm font-medium">
          비밀번호
        </label>
        <input
          id="operator-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "operator-password-error" : undefined}
          className={inputClassName}
        />
        {errors.password && (
          <p id="operator-password-error" role="alert" className="text-sm text-red-700">
            {errors.password}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-emerald-800 px-4 py-3 font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
      >
        {pending ? "로그인 중…" : "로그인"}
      </button>
      {!errors.email && !errors.password && message && (
        <p role="alert" className="text-sm text-red-700">
          {message}
        </p>
      )}
    </form>
  );
}
