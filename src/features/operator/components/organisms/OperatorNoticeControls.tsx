"use client";

import { useState, useTransition } from "react";

import { openNoticeBoardAction, removeNotice } from "@/features/operator/temple-notice/actions";

const errorClassName = "mt-3 rounded-md bg-red-50 px-4 py-3 text-sm break-keep text-red-800";

/** 공지 게시판이 없을 때: NOTICE 탭을 만듭니다 */
export function OperatorNoticeBoardOpenButton() {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function handleClick() {
    setMessage("");
    startTransition(async () => {
      // 성공하면 서버가 목록 화면으로 다시 보냅니다. 돌아온 값이 있으면 실패예요
      const result = await openNoticeBoardAction();
      setMessage(result.message);
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
      >
        {pending ? "여는 중…" : "공지 게시판 열기"}
      </button>
      {message && (
        <p role="alert" className={errorClassName}>
          {message}
        </p>
      )}
    </div>
  );
}

/** 공지 삭제 (확인 창을 거칩니다) */
export function OperatorNoticeDeleteButton({
  postUuid,
  title,
}: {
  postUuid: string;
  title: string;
}) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function handleClick() {
    if (!window.confirm(`"${title}" 공지를 지울까요?\n\n사찰 상세 "사찰 소식"에서도 사라져요.`)) {
      return;
    }
    setMessage("");
    startTransition(async () => {
      const result = await removeNotice(postUuid);
      setMessage(result.message);
    });
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="rounded-md border border-red-700 px-3 py-1.5 text-sm font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
      >
        {pending ? "지우는 중…" : "삭제"}
      </button>
      {message && (
        <p role="alert" className={errorClassName}>
          {message}
        </p>
      )}
    </div>
  );
}
