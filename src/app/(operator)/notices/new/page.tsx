import type { Metadata } from "next";
import Link from "next/link";

import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorNoticeForm } from "@/features/operator/components/organisms/OperatorNoticeForm";
import { saveNotice } from "@/features/operator/temple-notice/actions";

export const metadata: Metadata = { title: "공지 쓰기 · 사찰 운영자" };

export default async function OperatorNoticeNewPage() {
  await requireOperatorSession();

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-3xl px-4 py-8 sm:px-8">
      <Link href="/notices" className="text-sm text-emerald-900 underline underline-offset-4">
        ← 공지사항
      </Link>
      <h1 className="mt-3 text-2xl font-bold">공지 쓰기</h1>
      <OperatorNoticeForm action={saveNotice.bind(null, null)} />
    </main>
  );
}
