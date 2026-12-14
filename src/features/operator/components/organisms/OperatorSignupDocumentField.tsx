"use client";

import { useRef, useState, type ChangeEvent } from "react";

import { prepareSignupDocumentAction } from "@/features/operator/signup/actions";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_LIMITS,
  checkDocumentFile,
} from "@/features/operator/signup/signup-rules";

export type SignupDocument = {
  key: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  state: "uploading" | "done" | "error";
  mediaUuid?: string;
  message?: string;
};

type Props = {
  documents: SignupDocument[];
  onChange: (update: (previous: SignupDocument[]) => SignupDocument[]) => void;
  /** 인증 시간이 지나 업로드 주소를 받지 못했을 때 */
  onExpired: (message: string) => void;
  error?: string;
};

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

/** 증빙 1개: 주소 받기 → 브라우저가 S3에 직접 PUT */
async function uploadDocument(file: File) {
  const prepared = await prepareSignupDocumentAction({
    originalFileName: file.name,
    mimeType: file.type,
    fileSize: file.size,
  });
  if (!prepared.ok) return prepared;
  try {
    const response = await fetch(prepared.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok)
      return { ok: false as const, message: "파일을 올리지 못했어요. 다시 시도해 주세요." };
  } catch {
    return { ok: false as const, message: "파일을 올리지 못했어요. 연결을 확인해 주세요." };
  }
  return { ok: true as const, mediaUuid: prepared.mediaUuid };
}

/** 사업자등록증·고유번호증 등 증빙 1~5개 */
export function OperatorSignupDocumentField({ documents, onChange, onExpired, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const kept = documents.filter((document) => document.state !== "error");
  const full = kept.length >= DOCUMENT_LIMITS.maxCount;

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setNotice("");
    const room = DOCUMENT_LIMITS.maxCount - kept.length;
    if (files.length > room) {
      setNotice(`증빙 파일은 최대 ${DOCUMENT_LIMITS.maxCount}개까지 올릴 수 있어요.`);
    }

    for (const file of files.slice(0, Math.max(0, room))) {
      const key = crypto.randomUUID();
      const metadata = { originalFileName: file.name, mimeType: file.type, fileSize: file.size };
      const problem = checkDocumentFile(metadata);
      if (problem) {
        onChange((previous) => [
          ...previous,
          { key, ...metadata, state: "error", message: problem },
        ]);
        continue;
      }
      onChange((previous) => [...previous, { key, ...metadata, state: "uploading" }]);
      const result = await uploadDocument(file);
      if (!result.ok && "expired" in result && result.expired) {
        onChange((previous) => previous.filter((document) => document.key !== key));
        onExpired(result.message);
        return;
      }
      onChange((previous) =>
        previous.map((document) =>
          document.key !== key
            ? document
            : result.ok
              ? { ...document, state: "done", mediaUuid: result.mediaUuid }
              : { ...document, state: "error", message: result.message },
        ),
      );
    }
  }

  return (
    <fieldset className="space-y-3" aria-describedby="signup-documents-help">
      <legend className="text-sm font-medium">증빙 서류</legend>
      <p id="signup-documents-help" className="text-sm text-zinc-600">
        사업자등록증 또는 고유번호증을 올려 주세요. PDF · JPG · PNG, 1개 10MB 이하, 최대{" "}
        {DOCUMENT_LIMITS.maxCount}개
      </p>

      {documents.length > 0 && (
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200">
          {documents.map((document) => (
            <li key={document.key} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{document.originalFileName}</p>
                <p
                  className={
                    document.state === "error" ? "text-red-700" : "text-zinc-500 tabular-nums"
                  }
                >
                  {document.state === "uploading"
                    ? "올리는 중…"
                    : document.state === "error"
                      ? document.message
                      : `${formatSize(document.fileSize)} · 올림`}
                </p>
              </div>
              <button
                type="button"
                disabled={document.state === "uploading"}
                onClick={() =>
                  onChange((previous) => previous.filter((item) => item.key !== document.key))
                }
                className="shrink-0 rounded px-2 py-1 text-zinc-600 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-800 disabled:opacity-50"
              >
                삭제<span className="sr-only"> {document.originalFileName}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={inputRef}
        id="signup-documents"
        type="file"
        accept={DOCUMENT_ACCEPT}
        multiple
        className="sr-only"
        onChange={handleFiles}
        tabIndex={-1}
        aria-hidden="true"
      />
      <button
        type="button"
        disabled={full}
        onClick={() => inputRef.current?.click()}
        data-invalid={error ? "" : undefined}
        aria-describedby={error ? "signup-documents-error" : undefined}
        className="w-full rounded-md border border-dashed border-zinc-400 px-4 py-3 text-sm font-semibold text-zinc-700 hover:border-emerald-800 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 data-invalid:border-red-700"
      >
        {full ? "최대 개수를 올렸어요" : "파일 선택"}
      </button>
      {(error || notice) && (
        <p id="signup-documents-error" role="alert" className="text-sm text-red-700">
          {error || notice}
        </p>
      )}
    </fieldset>
  );
}
