import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getOperatorSession } from "@/features/operator/auth/session";
import { OperatorSignupForm } from "@/features/operator/components/organisms/OperatorSignupForm";

export const metadata: Metadata = {
  title: "사찰 운영자 가입",
};

export default async function OperatorSignupPage() {
  if (await getOperatorSession()) redirect("/");
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12 sm:py-16">
      <section
        aria-labelledby="operator-signup-title"
        className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <h1 id="operator-signup-title" className="text-2xl font-bold">
          사찰 운영자 가입
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          사찰을 대표해 가입을 신청해 주세요. 관리자 심사 후 승인되면 로그인할 수 있어요.
        </p>
        <OperatorSignupForm />
      </section>
      <p className="mt-6 text-center text-sm text-zinc-600">
        이미 계정이 있나요?{" "}
        <Link
          href="/login"
          className="font-semibold text-emerald-800 underline-offset-2 hover:underline"
        >
          로그인
        </Link>
      </p>
    </main>
  );
}
