"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import type { TempleStatus } from "@/features/operator/api/operator-temple-api";
import { templeStatusLabels } from "@/features/operator/components/organisms/OperatorTempleInfo";
import { changeTempleStatusAction } from "@/features/operator/temple-status/actions";
import {
  TEMPLE_STATUS_REASON_MAX,
  templeStatusActionLabel,
  templeStatusConfirmMessages,
  templeStatusDescriptions,
  templeStatusTransitions,
} from "@/features/operator/temple-status/temple-status-rules";

type Notice = { tone: "error" | "done"; text: string } | null;

const doneMessages: Partial<Record<TempleStatus, string>> = {
  ACTIVE: "운영을 시작했어요. 이제 사용자 사이트에 사찰이 보여요.",
  INACTIVE: "운영을 쉬도록 바꿨어요.",
  CLOSED: "운영을 종료했어요.",
};

/** 사찰 설정 화면의 운영 상태 바꾸기. 버튼을 누르면 확인 칸이 열리고, 사유(선택)를 적고 확정합니다 */
export function OperatorTempleStatusControl({ status }: Readonly<{ status: TempleStatus }>) {
  const router = useRouter();
  const [target, setTarget] = useState<TempleStatus | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();
  const targets = templeStatusTransitions[status];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target || pending) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "");
    startTransition(async () => {
      const result = await changeTempleStatusAction(target, reason);
      if (result.ok) {
        setTarget(null);
        setNotice({ tone: "done", text: doneMessages[target] ?? "운영 상태를 바꿨어요." });
        router.refresh();
        return;
      }
      setNotice({ tone: "error", text: result.message });
    });
  }

  return (
    <section
      aria-labelledby="temple-status-title"
      className="mt-6 rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="temple-status-title" className="font-semibold text-zinc-900">
        운영 상태
      </h2>
      <p className="mt-2 text-sm text-zinc-900">
        지금 상태: <strong className="font-semibold">{templeStatusLabels[status]}</strong>
      </p>
      <p className="mt-1 text-sm break-keep text-zinc-600">{templeStatusDescriptions[status]}</p>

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

      {targets.length > 0 && !target && (
        <div className="mt-4 flex flex-wrap gap-2">
          {targets.map((next) => (
            <button
              key={next}
              type="button"
              onClick={() => {
                setNotice(null);
                setTarget(next);
              }}
              className={
                next === "CLOSED"
                  ? "cursor-pointer rounded-md border border-red-700 px-4 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                  : "cursor-pointer rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              }
            >
              {templeStatusActionLabel(status, next)}
            </button>
          ))}
        </div>
      )}

      {target && (
        <form
          noValidate
          onSubmit={handleSubmit}
          aria-labelledby="temple-status-confirm-title"
          className={`mt-4 rounded-lg border p-4 ${
            target === "CLOSED" ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"
          }`}
        >
          <h3 id="temple-status-confirm-title" className="font-semibold text-zinc-900">
            {templeStatusLabels[status]} → {templeStatusLabels[target]}로 바꿀까요?
          </h3>
          <p
            className={`mt-1 text-sm break-keep ${target === "CLOSED" ? "font-medium text-red-800" : "text-zinc-700"}`}
          >
            {templeStatusConfirmMessages[target]}
          </p>

          <div className="mt-3 space-y-2">
            <label
              htmlFor="temple-status-reason"
              className="block text-sm font-medium text-zinc-700"
            >
              변경 사유 (선택)
            </label>
            <textarea
              id="temple-status-reason"
              name="reason"
              rows={2}
              maxLength={TEMPLE_STATUS_REASON_MAX}
              className="w-full rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            />
          </div>

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setTarget(null)}
              disabled={pending}
              className="cursor-pointer rounded-md border border-zinc-400 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={pending}
              className={`cursor-pointer rounded-md px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                target === "CLOSED"
                  ? "bg-red-700 hover:bg-red-800"
                  : "bg-emerald-800 hover:bg-emerald-900"
              }`}
            >
              {pending ? "바꾸는 중…" : templeStatusActionLabel(status, target)}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
