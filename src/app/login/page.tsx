import type { Metadata } from "next";

import { OperatorLoginForm } from "@/features/operator/components/organisms/OperatorLoginForm";

export const metadata: Metadata = {
  title: "사찰 운영자 로그인",
};

export default function OperatorLoginPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
      <section
        aria-labelledby="operator-login-title"
        className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <h1 id="operator-login-title" className="text-2xl font-bold">
          사찰 운영자 로그인
        </h1>
        <p className="mt-2 text-sm text-zinc-600">등록한 이메일과 비밀번호를 입력해 주세요.</p>
        <OperatorLoginForm />
      </section>
    </main>
  );
}
