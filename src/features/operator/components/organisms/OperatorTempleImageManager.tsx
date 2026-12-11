"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ChangeEvent } from "react";

import type { TempleImage, TempleImageUsage } from "@/features/operator/api/operator-temple-api";
import { IMAGE_ACCEPT, checkImageFile } from "@/features/operator/program-image/image-rules";
import {
  attachTempleImage,
  prepareTempleImageUpload,
  removeTempleImage,
  setTempleRepresentative,
  type TempleImageActionResult,
} from "@/features/operator/temple-image/actions";
import {
  TEMPLE_IMAGES_PER_TAB,
  templeImageTabs,
} from "@/features/operator/temple-image/temple-image-rules";

type Notice = { tone: "error" | "done"; text: string } | null;

/** 사진 1장 올리기: 주소 받기 → 브라우저가 S3에 직접 PUT → Media 등록 · 사찰에 붙이기 */
async function uploadOne(usage: TempleImageUsage, file: File): Promise<TempleImageActionResult> {
  const metadata = { originalFileName: file.name, mimeType: file.type, fileSize: file.size };

  const prepared = await prepareTempleImageUpload(usage, metadata);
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

  return attachTempleImage(usage, { ...metadata, storageKey: prepared.storageKey });
}

export function OperatorTempleImageManager({ images }: Readonly<{ images: TempleImage[] }>) {
  const router = useRouter();
  const inputRefs = useRef<Partial<Record<TempleImageUsage, HTMLInputElement | null>>>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [progress, setProgress] = useState<{ usage: TempleImageUsage; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleFiles(usage: TempleImageUsage, event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (files.length === 0) return;

    const remaining =
      TEMPLE_IMAGES_PER_TAB - images.filter((image) => image.usageType === usage).length;
    if (files.length > remaining) {
      setNotice({ tone: "error", text: `이 탭에는 사진을 ${remaining}장 더 올릴 수 있어요.` });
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
        setProgress({ usage, text: `${done + 1} / ${files.length}장 올리는 중…` });
        const result = await uploadOne(usage, file);
        if (!result.ok) {
          setNotice({ tone: "error", text: `${file.name}: ${result.message}` });
          break;
        }
        done += 1;
      }
      setProgress(null);
      if (done === files.length) setNotice({ tone: "done", text: `사진 ${done}장을 올렸어요.` });
      router.refresh();
    });
  }

  function run(action: () => Promise<TempleImageActionResult>, doneText: string) {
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
      aria-labelledby="temple-image-title"
      className="mt-6 rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="temple-image-title" className="font-semibold text-zinc-900">
        사찰 사진
      </h2>
      <p className="mt-1 text-sm break-keep text-zinc-600">
        JPG · PNG · WebP, 1장에 10MB 이하. 탭마다 {TEMPLE_IMAGES_PER_TAB}장까지 올릴 수 있어요. 대표
        사진(두 탭 통틀어 1장)이 사찰 목록에 보여요.
      </p>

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

      {templeImageTabs.map((tab) => {
        const tabImages = images.filter((image) => image.usageType === tab.usage);
        const full = tabImages.length >= TEMPLE_IMAGES_PER_TAB;
        const inputId = `temple-image-input-${tab.usage}`;

        return (
          <div key={tab.usage} className="mt-6 min-w-0">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900">
                  {tab.label} ({tabImages.length} / {TEMPLE_IMAGES_PER_TAB})
                </h3>
                <p className="mt-1 text-sm break-keep text-zinc-600">{tab.description}</p>
              </div>

              <input
                ref={(element) => {
                  inputRefs.current[tab.usage] = element;
                }}
                id={inputId}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                className="sr-only"
                onChange={(event) => handleFiles(tab.usage, event)}
                disabled={pending || full}
              />
              <button
                type="button"
                onClick={() => inputRefs.current[tab.usage]?.click()}
                disabled={pending || full}
                className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
              >
                {pending && progress?.usage === tab.usage ? progress.text : `${tab.label} 올리기`}
              </button>
            </div>

            {tabImages.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-zinc-300 px-4 py-6 text-center text-sm break-keep text-zinc-600">
                {images.length === 0
                  ? "아직 사진이 없어요. 처음 올린 사진이 대표 사진이 돼요."
                  : "이 탭에는 아직 사진이 없어요."}
              </p>
            ) : (
              <ul className="mt-3 grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
                {tabImages.map((image, index) => (
                  <li
                    key={image.mediaUuid}
                    className="min-w-0 overflow-hidden rounded-lg border border-zinc-200"
                  >
                    <div className="relative aspect-[4/3] bg-zinc-100">
                      <Image
                        src={image.mediaUrl}
                        alt={`${tab.label} ${index + 1}${image.representative ? " (대표)" : ""}`}
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 25vw, 50vw"
                        className="object-cover"
                      />
                      {image.representative && (
                        <span className="absolute top-2 left-2 rounded-full bg-emerald-800 px-2 py-0.5 text-xs font-semibold text-white">
                          대표
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 p-2">
                      {!image.representative && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            run(
                              () => setTempleRepresentative(image.mediaUuid),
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
                          run(() => removeTempleImage(image.mediaUuid), "사진을 지웠어요.");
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
          </div>
        );
      })}
    </section>
  );
}
