"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { changeProgramSaleStatus } from "@/features/operator/program-status/actions";

type Props = {
  programUuid: string;
  status: "ACTIVE" | "SUSPENDED";
  imageCount: number;
  adminSuspended: boolean;
};

type Notice = { tone: "error" | "done"; text: string } | null;

export function OperatorProgramStatusControl({
  programUuid,
  status,
  imageCount,
  adminSuspended,
}: Props) {
  const router = useRouter();
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();

  const selling = status === "ACTIVE";
  // 화면에서 미리 알려 주는 조건 (최종 확인은 백엔드)
  const blockedReason = selling
    ? null
    : adminSuspended
      ? "관리자가 판매를 멈춘 프로그램이라 다시 판매할 수 없어요."
      : imageCount === 0
        ? "판매하려면 사진이 1장 이상 있어야 해요."
        : null;

  function handleClick() {
    const next = selling ? "SUSPENDED" : "ACTIVE";
    const question = selling
      ? "판매를 중지할까요? 사용자 화면에서 새 예약을 받을 수 없게 돼요."
      : "판매를 시작할까요? 사용자 화면에 프로그램이 보이고 예약을 받을 수 있게 돼요.";
    if (!window.confirm(question)) return;

    setNotice(null);
    startTransition(async () => {
      const result = await changeProgramSaleStatus(programUuid, next);
      setNotice(
        result.ok
          ? {
              tone: "done",
              text: next === "ACTIVE" ? "판매를 시작했어요." : "판매를 중지했어요.",
            }
          : { tone: "error", text: result.message },
      );
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="program-status-title"
      className="mt-4 rounded-lg border border-zinc-200 bg-white p-4"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="program-status-title" className="font-semibold text-zinc-900">
            판매 상태: {selling ? "판매 중" : "판매 중지"}
          </h2>
          <p className="mt-1 text-sm break-keep text-zinc-600">
            {blockedReason ??
              (selling
                ? "사용자 화면에 보이고 예약을 받고 있어요."
                : "사용자 화면에 보이지 않아요. 준비가 끝나면 판매를 시작해 주세요.")}
          </p>
        </div>

        <button
          type="button"
          onClick={handleClick}
          disabled={pending || blockedReason !== null}
          className={`shrink-0 rounded-md px-4 py-2.5 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60 ${
            selling
              ? "border border-zinc-400 text-zinc-800 hover:bg-zinc-50"
              : "bg-emerald-800 text-white hover:bg-emerald-900"
          }`}
        >
          {pending ? "바꾸는 중…" : selling ? "판매 중지" : "판매 시작"}
        </button>
      </div>

      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`mt-3 rounded-md px-4 py-3 text-sm break-keep ${
            notice.tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </p>
      )}
    </section>
  );
}
