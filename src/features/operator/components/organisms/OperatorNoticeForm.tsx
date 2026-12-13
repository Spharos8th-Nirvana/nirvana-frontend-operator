"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import type { NoticeFormState } from "@/features/operator/temple-notice/actions";
import { NOTICE_LIMITS } from "@/features/operator/temple-notice/notice-form";

type Props = {
  action: (previous: NoticeFormState, formData: FormData) => Promise<NoticeFormState>;
  /** 수정이면 원래 제목·내용(글 상자용 글자) */
  initial?: { title: string; content: string };
};

const initialState: NoticeFormState = { message: "" };

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

/** 사찰 공지 쓰기·수정: 제목 + 여러 줄 내용 (줄마다 문단으로 저장) */
export function OperatorNoticeForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [titleLength, setTitleLength] = useState([...(initial?.title ?? "")].length);
  const isEdit = Boolean(initial);

  return (
    <form action={formAction} noValidate className="mt-6 space-y-6">
      {state.message && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm break-keep text-red-800">
          {state.message}
        </p>
      )}

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="notice-title" className="text-sm font-medium text-zinc-700">
            제목
          </label>
          <span className="text-xs text-zinc-500 tabular-nums">
            {titleLength} / {NOTICE_LIMITS.title}
          </span>
        </div>
        <input
          id="notice-title"
          name="title"
          defaultValue={initial?.title}
          maxLength={NOTICE_LIMITS.title}
          aria-invalid={state.errors?.title ? true : undefined}
          aria-describedby={state.errors?.title ? "notice-title-error" : undefined}
          onChange={(event) => setTitleLength([...event.target.value].length)}
          className={inputClassName}
        />
        {state.errors?.title && (
          <p id="notice-title-error" className="text-sm break-keep text-red-700">
            {state.errors.title}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="notice-content" className="block text-sm font-medium text-zinc-700">
          내용
        </label>
        <p id="notice-content-help" className="text-xs break-keep text-zinc-500">
          줄을 바꾸면 문단이 나뉘어 사찰 상세 &quot;사찰 소식&quot;에 그대로 보여요.
        </p>
        <textarea
          id="notice-content"
          name="content"
          rows={12}
          defaultValue={initial?.content}
          aria-invalid={state.errors?.content ? true : undefined}
          aria-describedby={
            state.errors?.content
              ? "notice-content-help notice-content-error"
              : "notice-content-help"
          }
          className={`${inputClassName} leading-relaxed`}
        />
        {state.errors?.content && (
          <p id="notice-content-error" className="text-sm break-keep text-red-700">
            {state.errors.content}
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Link
          href="/notices"
          className="rounded-md border border-zinc-400 px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          취소
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
        >
          {pending ? "저장 중…" : isEdit ? "수정 완료" : "공지 올리기"}
        </button>
      </div>
    </form>
  );
}
