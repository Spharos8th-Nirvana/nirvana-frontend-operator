"use client";

import { useRef, useState, useTransition } from "react";

import { sendSignupCodeAction, verifySignupCodeAction } from "@/features/operator/signup/actions";
import { validateSignupCode, validateSignupEmail } from "@/features/operator/signup/signup-rules";

import { signupInputClassName, signupPrimaryButtonClassName } from "./operator-signup-styles";

type Props = {
  /** 앞 단계에서 돌아왔을 때 채워 둘 이메일 */
  initialEmail: string;
  /** 인증 시간이 지나 돌아왔을 때 보여 줄 안내 */
  notice: string;
  onVerified: (email: string) => void;
};

/** 1단계: 이메일로 받은 인증번호 6자리 확인 */
export function OperatorSignupEmailStep({ initialEmail, notice, onVerified }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [codeError, setCodeError] = useState<string>();
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  function sendCode() {
    const error = validateSignupEmail(email);
    setEmailError(error);
    setStatus("");
    if (error) {
      emailRef.current?.focus();
      return;
    }
    startTransition(async () => {
      const result = await sendSignupCodeAction(email);
      if (!result.ok) {
        setEmailError(result.message);
        emailRef.current?.focus();
        return;
      }
      setSentTo(email.trim());
      setCode("");
      setCodeError(undefined);
      setStatus("인증번호를 보냈어요. 메일함을 확인해 주세요. (5분 동안 유효)");
      requestAnimationFrame(() => codeRef.current?.focus());
    });
  }

  function verifyCode() {
    if (!sentTo) return;
    const error = validateSignupCode(code);
    setCodeError(error);
    if (error) {
      codeRef.current?.focus();
      return;
    }
    startTransition(async () => {
      const result = await verifySignupCodeAction(sentTo, code);
      if (!result.ok) {
        setCodeError(result.message);
        codeRef.current?.focus();
        return;
      }
      onVerified(sentTo);
    });
  }

  return (
    <div className="space-y-5">
      {notice && (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {notice}
        </p>
      )}

      <div className="space-y-2">
        <label htmlFor="signup-email" className="block text-sm font-medium">
          이메일 (로그인 아이디)
        </label>
        <div className="flex gap-2">
          <input
            ref={emailRef}
            id="signup-email"
            type="email"
            autoComplete="email"
            maxLength={255}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (sentTo) setSentTo(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                sendCode();
              }
            }}
            placeholder="operator@example.com"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "signup-email-error" : undefined}
            className={`${signupInputClassName} min-w-0 flex-1`}
          />
          <button
            type="button"
            onClick={sendCode}
            disabled={pending}
            className="shrink-0 rounded-md border border-emerald-800 px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {sentTo ? "다시 받기" : "인증번호 받기"}
          </button>
        </div>
        {emailError && (
          <p id="signup-email-error" role="alert" className="text-sm text-red-700">
            {emailError}
          </p>
        )}
        {status && !emailError && (
          <p role="status" className="text-sm text-zinc-600">
            {status}
          </p>
        )}
      </div>

      {sentTo && (
        <div className="space-y-2">
          <label htmlFor="signup-code" className="block text-sm font-medium">
            인증번호 6자리
          </label>
          <input
            ref={codeRef}
            id="signup-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                verifyCode();
              }
            }}
            aria-invalid={Boolean(codeError)}
            aria-describedby={codeError ? "signup-code-error" : undefined}
            className={`${signupInputClassName} tracking-[0.3em] tabular-nums`}
          />
          {codeError && (
            <p id="signup-code-error" role="alert" className="text-sm text-red-700">
              {codeError}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={verifyCode}
        disabled={!sentTo || pending}
        className={signupPrimaryButtonClassName}
      >
        {pending && sentTo ? "확인 중…" : "인증하고 다음으로"}
      </button>
    </div>
  );
}
