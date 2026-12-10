import type { Metadata } from "next";

import { logoutOperator } from "@/features/operator/auth/actions";
import { requireOperatorSession } from "@/features/operator/auth/session";

export const metadata: Metadata = { title: "사찰 운영자" };

export default async function OperatorHomePage() {
  await requireOperatorSession();

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12 sm:px-10">
      <h1 className="text-2xl font-bold">사찰 운영자</h1>
      <p className="mt-2 text-sm text-zinc-600">로그인되었습니다.</p>
      <form action={logoutOperator} className="mt-6">
        <button type="submit" className="rounded-md border border-zinc-400 bg-white px-4 py-2 text-sm font-medium">
          로그아웃
        </button>
      </form>
    </main>
  );
}
