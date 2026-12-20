import type { Metadata } from "next";
import Link from "next/link";

import {
  getOwnerSignupProgress,
  type SignupApplicationStatus,
} from "@/features/operator/api/operator-signup-api";
import { readSignupStatusTicket } from "@/features/operator/signup/signup-cookie";

export const metadata: Metadata = {
  title: "운영자 가입 신청 결과",
};

type Notice = {
  title: string;
  body: string;
  action: { href: string; label: string };
  tone: "progress" | "done" | "failed";
};

const refresh = { href: "/signup/complete", label: "상태 다시 확인" };

const notices: Record<SignupApplicationStatus, Notice> = {
  PENDING_DOCUMENT: {
    title: "가입 신청을 접수하고 있어요",
    body: "증빙 서류를 등록하는 중이에요. 잠시 후 상태를 다시 확인해 주세요.",
    action: refresh,
    tone: "progress",
  },
  PENDING_REVIEW_SUBMISSION: {
    title: "가입 신청을 접수하고 있어요",
    body: "심사 요청을 보내는 중이에요. 잠시 후 상태를 다시 확인해 주세요.",
    action: refresh,
    tone: "progress",
  },
  PENDING_REVIEW: {
    title: "관리자가 심사하고 있어요",
    body: "사업자 정보와 증빙 서류를 확인한 뒤 승인해요. 승인되면 가입한 이메일로 로그인할 수 있어요.",
    action: refresh,
    tone: "progress",
  },
  APPROVED: {
    title: "가입이 승인됐어요",
    body: "가입한 이메일과 비밀번호로 로그인해 사찰 정보를 등록해 주세요.",
    action: { href: "/login", label: "로그인하기" },
    tone: "done",
  },
  REJECTED: {
    title: "가입 신청이 반려됐어요",
    body: "반려 사유는 가입한 이메일로 보내 드렸어요. 내용을 확인한 뒤 처음부터 다시 신청할 수 있어요.",
    action: { href: "/signup", label: "다시 가입 신청" },
    tone: "failed",
  },
  DOCUMENT_FAILED: {
    title: "증빙 서류를 등록하지 못했어요",
    body: "신청이 접수되지 않았어요. 이메일 인증부터 다시 신청해 주세요.",
    action: { href: "/signup", label: "다시 가입 신청" },
    tone: "failed",
  },
  REVIEW_SUBMISSION_FAILED: {
    title: "심사 요청을 보내지 못했어요",
    body: "신청이 접수되지 않았어요. 이메일 인증부터 다시 신청해 주세요.",
    action: { href: "/signup", label: "다시 가입 신청" },
    tone: "failed",
  },
};

const toneClass = {
  progress: "bg-emerald-50 text-emerald-900",
  done: "bg-emerald-800 text-white",
  failed: "bg-red-50 text-red-800",
} as const;

/** 가입 신청 뒤 진행 상태 (신청 번호·상태 토큰은 서버 쿠키에만 둡니다) */
export default async function OperatorSignupCompletePage() {
  const ticket = await readSignupStatusTicket();
  const progress = ticket
    ? await getOwnerSignupProgress(ticket.applicationUuid, ticket.statusToken)
    : ({ kind: "not-found" } as const);

  const notice: Notice =
    progress.kind === "found"
      ? notices[progress.status]
      : progress.kind === "not-found"
        ? {
            title: "가입 신청 정보를 찾을 수 없어요",
            body: "신청한 브라우저에서만 진행 상태를 볼 수 있어요. 심사 결과는 가입한 이메일로도 알려 드려요.",
            action: { href: "/login", label: "로그인으로" },
            tone: "failed",
          }
        : {
            title: "지금은 상태를 확인할 수 없어요",
            body: "잠시 후 다시 확인해 주세요. 신청은 이미 접수됐을 수 있으니 다시 신청하지 마세요.",
            action: refresh,
            tone: "progress",
          };

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12 sm:py-16">
      <section
        aria-labelledby="operator-signup-result-title"
        className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <p
          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${toneClass[notice.tone]}`}
        >
          운영자 가입 신청
        </p>
        <h1 id="operator-signup-result-title" className="mt-4 text-2xl font-bold">
          {notice.title}
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-600">{notice.body}</p>
        <Link
          href={notice.action.href}
          className="mt-7 block w-full rounded-md bg-emerald-800 px-4 py-3 text-center font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          {notice.action.label}
        </Link>
      </section>
    </main>
  );
}
