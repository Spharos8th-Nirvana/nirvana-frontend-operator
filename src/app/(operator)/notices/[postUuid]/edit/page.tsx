import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getNotice, type NoticeFailure } from "@/features/operator/api/operator-temple-notice-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorNoticeForm } from "@/features/operator/components/organisms/OperatorNoticeForm";
import { saveNotice } from "@/features/operator/temple-notice/actions";
import { noticeHtmlToText } from "@/features/operator/temple-notice/notice-form";

export const metadata: Metadata = { title: "공지 수정 · 사찰 운영자" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureNotices: Record<Exclude<NoticeFailure, "not-found">, string> = {
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "이 공지를 볼 권한이 없어요.",
  unavailable: "공지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

type Props = { params: Promise<{ postUuid: string }> };

export default async function OperatorNoticeEditPage({ params }: Props) {
  const session = await requireOperatorSession();
  const { postUuid } = await params;
  if (!UUID_PATTERN.test(postUuid)) notFound();

  const result = await getNotice(session, postUuid);
  if (result.kind === "not-found") notFound();

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-3xl px-4 py-8 sm:px-8">
      <Link href="/notices" className="text-sm text-emerald-900 underline underline-offset-4">
        ← 공지사항
      </Link>
      <h1 className="mt-3 text-2xl font-bold">공지 수정</h1>

      {result.kind === "ok" ? (
        <OperatorNoticeForm
          action={saveNotice.bind(null, postUuid)}
          initial={{
            title: result.notice.title,
            content: noticeHtmlToText(result.notice.content),
          }}
        />
      ) : (
        <p role="status" className="mt-4 text-sm break-keep text-zinc-700">
          {failureNotices[result.kind]}
        </p>
      )}
    </main>
  );
}
