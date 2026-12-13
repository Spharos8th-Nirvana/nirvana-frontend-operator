"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { OperatorRichTextEditor } from "@/features/operator/components/molecules/OperatorRichTextEditor";
import type { NoticeFormState } from "@/features/operator/temple-notice/actions";
import {
  prepareNoticeImageUpload,
  registerNoticeImage,
} from "@/features/operator/temple-notice/image-actions";
import { NOTICE_LIMITS } from "@/features/operator/temple-notice/notice-form";

type Props = {
  action: (previous: NoticeFormState, formData: FormData) => Promise<NoticeFormState>;
  /** 수정이면 원래 제목·내용(HTML) */
  initial?: { title: string; content: string };
};

const initialState: NoticeFormState = { message: "" };

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

/** 사진 1장 올리기: 주소 받기 → 브라우저가 S3에 직접 PUT → Media 등록. 성공하면 본문에 넣을 주소 */
async function uploadNoticeImage(file: File): Promise<{ url: string } | { error: string }> {
  const metadata = { originalFileName: file.name, mimeType: file.type, fileSize: file.size };

  const prepared = await prepareNoticeImageUpload(metadata);
  if (!prepared.ok) return { error: prepared.message };

  try {
    const response = await fetch(prepared.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) throw new Error("S3 upload failed");
  } catch {
    return { error: "사진 파일을 올리지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  const registered = await registerNoticeImage({ ...metadata, storageKey: prepared.storageKey });
  return registered.ok ? { url: registered.mediaUrl } : { error: registered.message };
}

/** 사찰 공지 쓰기·수정: 제목 + 에디터 내용(HTML) */
export function OperatorNoticeForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [titleLength, setTitleLength] = useState([...(initial?.title ?? "")].length);
  const [content, setContent] = useState(initial?.content ?? "");
  const [imageError, setImageError] = useState("");
  const isEdit = Boolean(initial);

  const contentError = state.errors?.content;
  const describedBy = [
    "notice-content-help",
    contentError && "notice-content-error",
    imageError && "notice-image-error",
  ]
    .filter(Boolean)
    .join(" ");

  async function handleImageUpload(file: File) {
    setImageError("");
    const result = await uploadNoticeImage(file);
    if ("error" in result) {
      setImageError(result.error);
      return null;
    }
    return result.url;
  }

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
        <p id="notice-content-label" className="text-sm font-medium text-zinc-700">
          내용
        </p>
        <p id="notice-content-help" className="text-xs break-keep text-zinc-500">
          쓴 모양 그대로 사찰 상세 &quot;사찰 소식&quot;에 보여요. 사진은 JPG · PNG · WebP, 1장에
          10MB까지 넣을 수 있어요.
        </p>
        <OperatorRichTextEditor
          id="notice-content"
          labelId="notice-content-label"
          invalid={Boolean(contentError)}
          describedBy={describedBy}
          initialContent={initial?.content}
          onImageUpload={handleImageUpload}
          onChange={setContent}
        />
        {/* 에디터 내용은 폼에 직접 들어가지 않아 숨은 칸으로 함께 보냅니다 */}
        <input type="hidden" name="content" value={content} />
        {imageError && (
          <p id="notice-image-error" role="alert" className="text-sm break-keep text-red-700">
            {imageError}
          </p>
        )}
        {contentError && (
          <p id="notice-content-error" className="text-sm break-keep text-red-700">
            {contentError}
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
