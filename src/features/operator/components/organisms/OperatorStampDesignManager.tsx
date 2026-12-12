"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { StampDesign } from "@/features/operator/api/operator-stamp-design-api";
import { OperatorStampDesignImage } from "@/features/operator/components/atoms/OperatorStampDesignImage";
import { OperatorStampDesignForm } from "@/features/operator/components/organisms/OperatorStampDesignForm";
import { activateStampDesignAction } from "@/features/operator/stamp-design/actions";
import {
  stampDesignStatusLabels,
  type StampDesignStatus,
} from "@/features/operator/stamp-design/stamp-design-rules";

type Notice = { tone: "error" | "done"; text: string } | null;

const statusClassNames: Record<StampDesignStatus, string> = {
  ACTIVE: "bg-emerald-800 text-white",
  DRAFT: "bg-amber-100 text-amber-900",
  DISABLED: "bg-zinc-200 text-zinc-700",
};

const dateFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const formatDate = (value: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? dateFormatter.format(date) : null;
};

export function OperatorStampDesignManager({ designs }: Readonly<{ designs: StampDesign[] }>) {
  const router = useRouter();
  /** "new" = 새 도안, 그 밖의 값 = 고치는 초안의 uuid */
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();
  const active = designs.find((design) => design.status === "ACTIVE");

  function handleDone(text: string) {
    setEditing(null);
    setNotice({ tone: "done", text });
    router.refresh();
  }

  function activate(design: StampDesign) {
    const confirmed = window.confirm(
      `"${design.name}" 도안을 사용할까요?\n지금 쓰는 도안은 사용 끝남이 되고, 이미 받은 스탬프는 그대로예요.`,
    );
    if (!confirmed) return;
    setNotice(null);
    startTransition(async () => {
      const result = await activateStampDesignAction(design.stampDesignUuid);
      setNotice(
        result.ok
          ? { tone: "done", text: "이제 이 도안으로 스탬프가 발급돼요." }
          : { tone: "error", text: result.message },
      );
      router.refresh();
    });
  }

  return (
    <div className="mt-6 space-y-6">
      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`rounded-md px-4 py-3 text-sm break-keep ${
            notice.tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </p>
      )}

      <section
        aria-labelledby="stamp-active-title"
        className="rounded-xl border border-zinc-200 bg-white p-5"
      >
        <h2 id="stamp-active-title" className="font-semibold text-zinc-900">
          지금 쓰는 도안
        </h2>
        {active ? (
          <div className="mt-4 flex min-w-0 flex-wrap items-center gap-4">
            <div className="w-28 shrink-0">
              <OperatorStampDesignImage src={active.imageUrl} alt={active.name} sizes="7rem" />
            </div>
            <div className="min-w-0">
              <p className="font-medium wrap-anywhere text-zinc-900">{active.name}</p>
              <p className="mt-1 text-sm text-zinc-600">버전 {active.versionNo}</p>
              {active.description && (
                <p className="mt-1 text-sm break-keep wrap-anywhere text-zinc-700">
                  {active.description}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-4 py-4 text-sm break-keep text-amber-900">
            아직 쓰는 도안이 없어요. 도안이 없으면 이용을 마친 방문자에게 스탬프가 발급되지 않아요.
            새 도안을 저장한 뒤 &quot;이 도안 사용하기&quot;를 눌러 주세요.
          </p>
        )}
      </section>

      <section aria-labelledby="stamp-list-title" className="space-y-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <h2 id="stamp-list-title" className="font-semibold text-zinc-900">
            도안 버전 ({designs.length})
          </h2>
          {editing !== "new" && (
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setEditing("new");
              }}
              disabled={pending}
              className="cursor-pointer rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              새 도안 만들기
            </button>
          )}
        </div>

        {editing === "new" && (
          <OperatorStampDesignForm onDone={handleDone} onCancel={() => setEditing(null)} />
        )}

        {designs.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 bg-white px-4 py-6 text-center text-sm break-keep text-zinc-600">
            아직 저장한 도안이 없어요.
          </p>
        ) : (
          <ul className="space-y-3">
            {designs.map((design) =>
              editing === design.stampDesignUuid ? (
                <li key={design.stampDesignUuid}>
                  <OperatorStampDesignForm
                    design={design}
                    onDone={handleDone}
                    onCancel={() => setEditing(null)}
                  />
                </li>
              ) : (
                <li
                  key={design.stampDesignUuid}
                  className="flex min-w-0 flex-wrap items-start gap-4 rounded-xl border border-zinc-200 bg-white p-4"
                >
                  <div className="w-20 shrink-0">
                    <OperatorStampDesignImage
                      src={design.imageUrl}
                      alt={design.name}
                      sizes="5rem"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClassNames[design.status]}`}
                      >
                        {stampDesignStatusLabels[design.status]}
                      </span>
                      <span className="text-sm text-zinc-600">버전 {design.versionNo}</span>
                      {formatDate(design.createdAt) && (
                        <span className="text-sm text-zinc-500">
                          {formatDate(design.createdAt)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-medium wrap-anywhere text-zinc-900">{design.name}</p>
                    {design.description && (
                      <p className="mt-1 text-sm break-keep wrap-anywhere text-zinc-700">
                        {design.description}
                      </p>
                    )}
                    {design.changeReason && (
                      <p className="mt-1 text-sm break-keep wrap-anywhere text-zinc-500">
                        변경 이유: {design.changeReason}
                      </p>
                    )}
                  </div>
                  {design.status === "DRAFT" && (
                    <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setNotice(null);
                          setEditing(design.stampDesignUuid);
                        }}
                        disabled={pending}
                        className="cursor-pointer rounded-md border border-zinc-400 px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        고치기
                      </button>
                      <button
                        type="button"
                        onClick={() => activate(design)}
                        disabled={pending}
                        className="cursor-pointer rounded-md bg-emerald-800 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        이 도안 사용하기
                      </button>
                    </div>
                  )}
                </li>
              ),
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
