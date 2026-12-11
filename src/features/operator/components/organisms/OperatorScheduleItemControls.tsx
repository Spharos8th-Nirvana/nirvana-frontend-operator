"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import type { ScheduleItem } from "@/features/operator/api/operator-schedule-api";
import {
  editSchedule,
  removeSchedule,
  setScheduleStatus,
  type ScheduleItemResult,
} from "@/features/operator/schedule/actions";
import {
  addDays,
  scheduleFieldNames,
  validateScheduleForm,
  type ScheduleFormErrors,
  type ScheduleFormValues,
} from "@/features/operator/schedule/schedule-form";

type Props = {
  programUuid: string;
  schedule: ScheduleItem;
  nights: number;
  minDate: string;
  maxDate: string | null;
};

type Notice = { tone: "error" | "done"; text: string } | null;

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

const labels: Record<keyof ScheduleFormValues, string> = {
  operationStartDate: "입실일",
  startTime: "시작 시각",
  endTime: "끝 시각",
  maxCapacity: "정원",
};

export function OperatorScheduleItemControls({
  programUuid,
  schedule,
  nights,
  minDate,
  maxDate,
}: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<ScheduleFormErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [startDate, setStartDate] = useState(schedule.operationStartDate);
  const [pending, startTransition] = useTransition();

  // 이미 시작했거나 끝난 회차는 수정 · 삭제 대신 판매 상태만 바꿉니다
  const upcoming = schedule.progress === null || schedule.progress === "UPCOMING";
  const idPrefix = `schedule-${schedule.scheduleUuid}`;

  function run(action: () => Promise<ScheduleItemResult>, doneText: string) {
    setNotice(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setEditing(false);
        setErrors({});
        setNotice({ tone: "done", text: doneText });
      } else {
        setErrors(result.errors ?? {});
        setNotice({ tone: "error", text: result.message });
      }
      router.refresh();
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      scheduleFieldNames.map((name) => [name, String(formData.get(name) ?? "")]),
    ) as ScheduleFormValues;

    const nextErrors = validateScheduleForm(values, nights);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      setNotice(null);
      return;
    }
    run(() => editSchedule(programUuid, schedule.scheduleUuid, values), "회차를 수정했어요.");
  }

  const nextStatus = schedule.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

  return (
    <div className="mt-3 min-w-0 basis-full">
      <div className="flex flex-wrap gap-2">
        {upcoming && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setEditing((current) => !current);
              setErrors({});
              setNotice(null);
              setStartDate(schedule.operationStartDate);
            }}
            aria-expanded={editing}
            aria-controls={`${idPrefix}-edit`}
            className="rounded-md border border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
          >
            {editing ? "수정 닫기" : "수정"}
          </button>
        )}

        {schedule.status !== "INACTIVE" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              const question =
                nextStatus === "SUSPENDED"
                  ? "이 회차의 판매를 중지할까요? 새 예약을 받지 않아요. 이미 받은 예약은 그대로예요."
                  : "이 회차를 다시 판매할까요?";
              if (!window.confirm(question)) return;
              run(
                () => setScheduleStatus(programUuid, schedule.scheduleUuid, nextStatus),
                nextStatus === "SUSPENDED" ? "회차 판매를 중지했어요." : "회차를 다시 판매해요.",
              );
            }}
            className="rounded-md border border-zinc-400 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
          >
            {nextStatus === "SUSPENDED" ? "판매 중지" : "다시 판매"}
          </button>
        )}

        {upcoming && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("이 회차를 지울까요? 지우면 되돌릴 수 없어요.")) return;
              run(() => removeSchedule(programUuid, schedule.scheduleUuid), "회차를 지웠어요.");
            }}
            className="rounded-md border border-red-700 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 disabled:opacity-60"
          >
            삭제
          </button>
        )}
      </div>

      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`mt-2 rounded-md px-3 py-2 text-sm break-keep ${
            notice.tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"
          }`}
        >
          {notice.text}
        </p>
      )}

      {editing && (
        <form
          id={`${idPrefix}-edit`}
          noValidate
          onSubmit={handleSubmit}
          className="mt-3 grid min-w-0 gap-3 rounded-lg bg-zinc-50 p-3 sm:grid-cols-4"
        >
          {scheduleFieldNames.map((name) => {
            const id = `${idPrefix}-${name}`;
            const error = errors[name];
            const defaultValue =
              name === "operationStartDate"
                ? schedule.operationStartDate
                : name === "startTime"
                  ? schedule.startTime.slice(0, 5)
                  : name === "endTime"
                    ? schedule.endTime.slice(0, 5)
                    : String(schedule.maxCapacity);

            return (
              <div key={name} className="min-w-0 space-y-1">
                <label htmlFor={id} className="block text-xs font-medium text-zinc-700">
                  {labels[name]}
                </label>
                <input
                  id={id}
                  name={name}
                  type={
                    name === "operationStartDate"
                      ? "date"
                      : name === "maxCapacity"
                        ? "number"
                        : "time"
                  }
                  min={
                    name === "operationStartDate"
                      ? minDate
                      : name === "maxCapacity"
                        ? "1"
                        : undefined
                  }
                  max={name === "operationStartDate" ? (maxDate ?? undefined) : undefined}
                  inputMode={name === "maxCapacity" ? "numeric" : undefined}
                  defaultValue={defaultValue}
                  onChange={(event) => {
                    if (name === "operationStartDate") setStartDate(event.currentTarget.value);
                    setErrors((current) => ({ ...current, [name]: undefined }));
                  }}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${id}-error` : undefined}
                  className={inputClassName}
                />
                {error && (
                  <p id={`${id}-error`} role="alert" className="text-xs break-keep text-red-700">
                    {error}
                  </p>
                )}
              </div>
            );
          })}

          <p className="text-xs break-keep text-zinc-600 sm:col-span-3">
            {nights === 0
              ? "당일 회차예요."
              : `퇴실일은 ${startDate ? addDays(startDate, nights) : "입실일 + " + nights + "박"}이에요.`}{" "}
            예약이 있으면 날짜 변경 · 정원 줄이기는 할 수 없어요.
          </p>

          <div className="flex justify-end sm:col-span-1">
            <button
              type="submit"
              disabled={pending}
              className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 disabled:opacity-60"
            >
              {pending ? "저장 중…" : "저장"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
