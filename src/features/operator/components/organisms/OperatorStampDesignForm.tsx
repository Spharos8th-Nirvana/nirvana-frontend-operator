"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type FormEvent,
} from "react";

import type { StampDesign } from "@/features/operator/api/operator-stamp-design-api";
import { OperatorStampDesignImage } from "@/features/operator/components/atoms/OperatorStampDesignImage";
import {
  prepareStampImageUpload,
  saveStampDesign,
  type StampDesignActionResult,
} from "@/features/operator/stamp-design/actions";
import {
  STAMP_DESIGN_LIMITS,
  STAMP_IMAGE_MIME_TYPE,
  checkStampImageFile,
  validateStampDesignForm,
  type StampDesignFormValues,
} from "@/features/operator/stamp-design/stamp-design-rules";

type FieldErrors = Partial<Record<keyof StampDesignFormValues | "image", string>>;

const inputClassName =
  "w-full rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

/** 저장: (새 이미지가 있으면) 주소 받기 → 브라우저가 S3에 직접 PUT → Media 등록 · 도안 저장 */
async function submitDesign(
  stampDesignUuid: string | undefined,
  values: StampDesignFormValues,
  file: File | null,
): Promise<StampDesignActionResult> {
  if (!file) return saveStampDesign({ stampDesignUuid, values });

  const metadata = { originalFileName: file.name, mimeType: file.type, fileSize: file.size };
  const prepared = await prepareStampImageUpload(metadata);
  if (!prepared.ok) return prepared;

  try {
    const response = await fetch(prepared.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) throw new Error("S3 upload failed");
  } catch {
    return { ok: false, message: "이미지 파일을 올리지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  return saveStampDesign({
    stampDesignUuid,
    values,
    image: { ...metadata, storageKey: prepared.storageKey },
  });
}

/** 새 도안 저장(design 없음) 또는 초안 수정(design 있음) */
export function OperatorStampDesignForm({
  design,
  onDone,
  onCancel,
}: Readonly<{
  design?: StampDesign;
  onDone: (message: string) => void;
  onCancel: () => void;
}>) {
  const formId = design ? `stamp-design-edit-${design.stampDesignUuid}` : "stamp-design-new";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();

  // 화면을 닫으면 미리보기용 임시 주소를 풀어 줍니다
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = "";
    if (!picked) return;

    const problem = checkStampImageFile({
      originalFileName: picked.name,
      mimeType: picked.type,
      fileSize: picked.size,
    });
    if (problem) {
      setErrors((prev) => ({ ...prev, image: problem }));
      return;
    }

    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = URL.createObjectURL(picked);
    setPreview(previewRef.current);
    setFile(picked);
    setErrors((prev) => ({ ...prev, image: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    const values: StampDesignFormValues = {
      name: String(formData.get("name") ?? ""),
      description: String(formData.get("description") ?? ""),
      changeReason: String(formData.get("changeReason") ?? ""),
    };
    const nextErrors: FieldErrors = validateStampDesignForm(values);
    if (!design && !file) nextErrors.image = "도안 이미지를 올려 주세요.";
    setErrors(nextErrors);
    setMessage(undefined);
    if (Object.values(nextErrors).some(Boolean)) return;

    startTransition(async () => {
      const result = await submitDesign(design?.stampDesignUuid, values, file);
      if (result.ok) {
        onDone(design ? "초안을 고쳤어요." : "새 도안을 초안으로 저장했어요.");
        return;
      }
      setMessage(result.message);
    });
  }

  const describedBy = (field: keyof FieldErrors) =>
    errors[field] ? `${formId}-${field}-error` : undefined;

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-labelledby={`${formId}-title`}
      className="rounded-xl border border-emerald-200 bg-white p-5"
    >
      <h3 id={`${formId}-title`} className="font-semibold text-zinc-900">
        {design ? `초안 고치기 (버전 ${design.versionNo})` : "새 도안 만들기"}
      </h3>
      <p className="mt-1 text-sm break-keep text-zinc-600">
        PNG 파일만, 1장에 10MB 이하. 배경이 투명한 정사각형 이미지를 권장해요. 저장하면 초안이 되고,
        &quot;이 도안 사용하기&quot;를 눌러야 스탬프에 쓰여요.
      </p>

      {message && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm break-keep text-red-800"
        >
          {message}
        </p>
      )}

      <div className="mt-4 grid min-w-0 gap-5 sm:grid-cols-[10rem_1fr]">
        <div className="min-w-0 space-y-2">
          <OperatorStampDesignImage
            src={preview ?? design?.imageUrl ?? null}
            alt={preview ? "새로 고른 도안 이미지" : "지금 도안 이미지"}
            sizes="10rem"
          />
          <input
            ref={fileInputRef}
            id={`${formId}-image`}
            type="file"
            accept={STAMP_IMAGE_MIME_TYPE}
            className="sr-only"
            onChange={handleFile}
            disabled={pending}
            aria-describedby={describedBy("image")}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={pending}
            className="w-full cursor-pointer rounded-md border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {file || design ? "이미지 바꾸기" : "이미지 고르기"}
          </button>
          {errors.image && (
            <p
              id={`${formId}-image-error`}
              role="alert"
              className="text-sm break-keep text-red-700"
            >
              {errors.image}
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <label htmlFor={`${formId}-name`} className="block text-sm font-medium text-zinc-700">
              도안 이름
            </label>
            <input
              id={`${formId}-name`}
              name="name"
              type="text"
              maxLength={STAMP_DESIGN_LIMITS.nameMax}
              defaultValue={design?.name ?? ""}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={describedBy("name")}
              className={inputClassName}
            />
            {errors.name && (
              <p id={`${formId}-name-error`} role="alert" className="text-sm text-red-700">
                {errors.name}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor={`${formId}-description`}
              className="block text-sm font-medium text-zinc-700"
            >
              설명 (선택)
            </label>
            <textarea
              id={`${formId}-description`}
              name="description"
              rows={2}
              maxLength={STAMP_DESIGN_LIMITS.descriptionMax}
              defaultValue={design?.description ?? ""}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={describedBy("description")}
              className={inputClassName}
            />
            {errors.description && (
              <p id={`${formId}-description-error`} role="alert" className="text-sm text-red-700">
                {errors.description}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor={`${formId}-changeReason`}
              className="block text-sm font-medium text-zinc-700"
            >
              변경 이유 (선택)
            </label>
            <input
              id={`${formId}-changeReason`}
              name="changeReason"
              type="text"
              maxLength={STAMP_DESIGN_LIMITS.changeReasonMax}
              defaultValue={design?.changeReason ?? ""}
              aria-invalid={Boolean(errors.changeReason)}
              aria-describedby={describedBy("changeReason")}
              className={inputClassName}
            />
            {errors.changeReason && (
              <p id={`${formId}-changeReason-error`} role="alert" className="text-sm text-red-700">
                {errors.changeReason}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="cursor-pointer rounded-md border border-zinc-400 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          취소
        </button>
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "저장하는 중…" : design ? "초안 저장" : "초안으로 저장"}
        </button>
      </div>
    </form>
  );
}
