import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getOperatorSession } from "@/features/operator/auth/session";
import { OperatorLoginForm } from "@/features/operator/components/organisms/OperatorLoginForm";

export const metadata: Metadata = {
  title: "사찰 운영자 로그인",
};

export default async function OperatorLoginPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ logout?: string | string[] }> }>) {
  if (await getOperatorSession()) redirect("/");
  const { logout } = await searchParams;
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
        {logout === "local" && (
          <p role="status" className="mt-3 text-sm text-zinc-600">
            이 브라우저에서는 로그아웃했습니다. 서버 세션 종료는 확인하지 못했습니다.
          </p>
        )}
        <OperatorLoginForm />
      </section>
      <p className="mt-6 text-center text-sm text-zinc-600">
        아직 운영자 계정이 없나요?{" "}
        <Link
          href="/signup"
          className="font-semibold text-emerald-800 underline-offset-2 hover:underline"
        >
          운영자 가입 신청
        </Link>
      </p>
    </main>
  );
}
