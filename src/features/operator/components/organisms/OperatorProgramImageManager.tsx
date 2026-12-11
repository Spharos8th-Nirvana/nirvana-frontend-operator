"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ChangeEvent } from "react";

import type { ProgramImage } from "@/features/operator/api/operator-schedule-api";
import {
  attachProgramImage,
  prepareProgramImageUpload,
  removeProgramImage,
  setProgramThumbnail,
  type ImageActionResult,
} from "@/features/operator/program-image/actions";
import {
  IMAGE_ACCEPT,
  PROGRAM_IMAGE_LIMITS,
  checkImageFile,
} from "@/features/operator/program-image/image-rules";

type Props = {
  programUuid: string;
  images: ProgramImage[];
};

type Notice = { tone: "error" | "done"; text: string } | null;

/** 사진 1장 올리기: 주소 받기 → 브라우저가 S3에 직접 PUT → Media 등록 · 프로그램에 붙이기 */
async function uploadOne(programUuid: string, file: File): Promise<ImageActionResult> {
  const metadata = { originalFileName: file.name, mimeType: file.type, fileSize: file.size };

  const prepared = await prepareProgramImageUpload(programUuid, metadata);
  if (!prepared.ok) return prepared;

  try {
    const response = await fetch(prepared.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) throw new Error("S3 upload failed");
  } catch {
    return { ok: false, message: "사진 파일을 올리지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  return attachProgramImage(programUuid, { ...metadata, storageKey: prepared.storageKey });
}

export function OperatorProgramImageManager({ programUuid, images }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [progress, setProgress] = useState("");
  const [pending, startTransition] = useTransition();

  const remaining = PROGRAM_IMAGE_LIMITS.maxImages - images.length;

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (files.length === 0) return;

    if (files.length > remaining) {
      setNotice({ tone: "error", text: `사진은 ${remaining}장 더 올릴 수 있어요.` });
      return;
    }
    for (const file of files) {
      const problem = checkImageFile({
        originalFileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      });
      if (problem) {
        setNotice({ tone: "error", text: `${file.name}: ${problem}` });
        return;
      }
    }

    setNotice(null);
    startTransition(async () => {
      let done = 0;
      // 순서가 섞이지 않게 1장씩 올립니다
      for (const file of files) {
        setProgress(`${done + 1} / ${files.length}장 올리는 중…`);
        const result = await uploadOne(programUuid, file);
        if (!result.ok) {
          setNotice({ tone: "error", text: `${file.name}: ${result.message}` });
          break;
        }
        done += 1;
      }
      setProgress("");
      if (done === files.length) setNotice({ tone: "done", text: `사진 ${done}장을 올렸어요.` });
      router.refresh();
    });
  }

  function run(action: () => Promise<ImageActionResult>, doneText: string) {
    setNotice(null);
    startTransition(async () => {
      const result = await action();
      setNotice(
        result.ok ? { tone: "done", text: doneText } : { tone: "error", text: result.message },
      );
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="program-image-title"
      className="mt-8 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6"
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="program-image-title" className="text-lg font-semibold text-zinc-900">
            사진 ({images.length} / {PROGRAM_IMAGE_LIMITS.maxImages})
          </h2>
          <p className="mt-1 text-sm break-keep text-zinc-600">
            JPG · PNG · WebP, 1장에 10MB 이하. 대표 사진이 목록과 검색 결과에 보여요. 판매를
            시작하려면 사진이 1장 이상 있어야 해요.
          </p>
        </div>

        <input
          ref={inputRef}
          id="program-image-input"
          type="file"
          accept={IMAGE_ACCEPT}
          multiple
          className="sr-only"
          onChange={handleFiles}
          disabled={pending || remaining <= 0}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={pending || remaining <= 0}
          className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
        >
          {pending && progress ? progress : "사진 올리기"}
        </button>
      </div>

      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`mt-4 rounded-md px-4 py-3 text-sm break-keep ${
            notice.tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </p>
      )}

      {images.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm break-keep text-zinc-600">
          아직 사진이 없어요. 첫 사진이 대표 사진이 돼요.
        </p>
      ) : (
        <ul className="mt-4 grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.mediaUuid}
              className="min-w-0 overflow-hidden rounded-lg border border-zinc-200"
            >
              <div className="relative aspect-[4/3] bg-zinc-100">
                <Image
                  src={image.mediaUrl}
                  alt={`프로그램 사진 ${index + 1}${image.thumbnailed ? " (대표)" : ""}`}
                  fill
                  unoptimized
                  sizes="(min-width: 640px) 25vw, 50vw"
                  className="object-cover"
                />
                {image.thumbnailed && (
                  <span className="absolute top-2 left-2 rounded-full bg-emerald-800 px-2 py-0.5 text-xs font-semibold text-white">
                    대표
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 p-2">
                {!image.thumbnailed && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      run(
                        () => setProgramThumbnail(programUuid, image.mediaUuid),
                        "대표 사진을 바꿨어요.",
                      )
                    }
                    className="rounded-md border border-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                  >
                    대표로
                  </button>
                )}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    if (!window.confirm("이 사진을 지울까요?")) return;
                    run(() => removeProgramImage(programUuid, image.mediaUuid), "사진을 지웠어요.");
                  }}
                  className="rounded-md border border-zinc-400 px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
                >
                  지우기
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
