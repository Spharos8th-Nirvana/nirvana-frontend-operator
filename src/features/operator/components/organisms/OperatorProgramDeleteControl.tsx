"use client";

import { useState, useTransition } from "react";

import { removeProgram } from "@/features/operator/program-delete/actions";

type Props = {
  programUuid: string;
  programName: string;
  /** 오늘 이후 회차 수. 1개 이상이면 미리 막습니다 (지난 회차는 백엔드가 확인) */
  upcomingScheduleCount: number | null;
};

export function OperatorProgramDeleteControl({
  programUuid,
  programName,
  upcomingScheduleCount,
}: Props) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const blockedReason =
    upcomingScheduleCount && upcomingScheduleCount > 0
      ? `다가오는 회차가 ${upcomingScheduleCount}개 있어 지울 수 없어요. 회차를 먼저 지워 주세요.`
      : null;

  function handleClick() {
    const question = `"${programName}" 프로그램을 지울까요?\n\n판매를 시작한 적이 없거나, 예약 이력 없이 판매 시작 후 7일이 지나지 않았으면 완전히 지워지고 되돌릴 수 없어요. 그 밖에는 지우는 대신 판매 중지로 바뀌어요.`;
    if (!window.confirm(question)) return;

    setMessage("");
    startTransition(async () => {
      // 성공하면 서버가 다른 화면으로 보냅니다. 돌아온 값이 있으면 실패예요
      const result = await removeProgram(programUuid);
      setMessage(result.message);
    });
  }

  return (
    <section
      aria-labelledby="program-delete-title"
      className="mt-10 rounded-xl border border-red-200 bg-white p-5"
    >
      <h2 id="program-delete-title" className="font-semibold text-red-900">
        프로그램 삭제
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm break-keep text-zinc-700">
        <li>지난 회차를 포함해 회차가 하나도 없어야 지울 수 있어요.</li>
        <li>
          판매를 시작한 적이 없거나, 예약 이력 없이 판매 시작 후 7일이 지나지 않았으면 완전히
          지워져요. 되돌릴 수 없어요.
        </li>
        <li>그 밖에는 지우는 대신 판매 중지로 바뀌어요.</li>
      </ul>

      {blockedReason && <p className="mt-3 text-sm break-keep text-amber-900">{blockedReason}</p>}

      {message && (
        <p
          role="alert"
          className="mt-3 rounded-md bg-red-50 px-4 py-3 text-sm break-keep text-red-800"
        >
          {message}
        </p>
      )}

      <button
        type="button"
        onClick={handleClick}
        disabled={pending || blockedReason !== null}
        className="mt-4 rounded-md border border-red-700 px-4 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
      >
        {pending ? "지우는 중…" : "프로그램 삭제"}
      </button>
    </section>
  );
}
