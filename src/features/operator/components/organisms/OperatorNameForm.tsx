"use client";

import { startTransition, useActionState, useRef, useState, type FormEvent } from "react";

import { updateOperatorName, type NameFormState } from "@/features/operator/profile/actions";
import { validateOperatorName } from "@/features/operator/profile/validate-profile";

const initialState: NameFormState = { status: "idle", message: "" };

const inputClassName =
  "w-full rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

export function OperatorNameForm({ name, email }: Readonly<{ name: string; email: string }>) {
  const [state, action, pending] = useActionState(updateOperatorName, initialState);
  const [clientError, setClientError] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  const savedName = state.status === "success" && state.name ? state.name : name;
  const error = clientError ?? (state.status === "error" ? state.message : undefined);

  // form action을 그대로 쓰면 React가 제출 뒤 칸을 처음 값으로 되돌립니다.
  // 저장에 실패해도 입력한 이름이 남도록 직접 제출합니다.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = validateOperatorName(inputRef.current?.value ?? "");
    setClientError(message);
    if (message) {
      inputRef.current?.focus();
      return;
    }
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <section
      aria-labelledby="profile-account-title"
      className="rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="profile-account-title" className="font-semibold text-zinc-900">
        계정 정보
      </h2>
      <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="space-y-2">
          <label htmlFor="profile-name" className="block text-sm font-medium text-zinc-700">
            이름
          </label>
          <input
            ref={inputRef}
            id="profile-name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={100}
            defaultValue={savedName}
            key={savedName}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "profile-name-error" : undefined}
            onChange={() => setClientError(undefined)}
            className={inputClassName}
          />
          {error && (
            <p id="profile-name-error" role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <label htmlFor="profile-email" className="block text-sm font-medium text-zinc-700">
            이메일 (로그인 ID)
          </label>
          <input
            id="profile-email"
            type="email"
            value={email}
            readOnly
            className="w-full rounded-md border border-zinc-300 bg-zinc-100 px-3 py-2.5 text-base text-zinc-700 wrap-anywhere"
          />
        </div>
        <div className="flex items-center justify-end gap-3">
          {state.status === "success" && !clientError && (
            <p role="status" className="text-sm break-keep text-emerald-800">
              {state.message}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {pending ? "저장 중…" : "저장"}
          </button>
        </div>
      </form>
    </section>
  );
}
