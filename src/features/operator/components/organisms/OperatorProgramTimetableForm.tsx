"use client";

import { startTransition, useActionState, useRef, useState, type FormEvent } from "react";

import type { TimetableFormState } from "@/features/operator/program-timetable/actions";
import {
  TIMETABLE_DESCRIPTION_MAX,
  TIMETABLE_MAX_ROWS,
  TIMETABLE_TITLE_MAX,
  lastDayNo,
  validateTimetable,
  type TimetableRowErrors,
  type TimetableRowValues,
} from "@/features/operator/program-timetable/timetable-rules";

type Row = TimetableRowValues & { key: number };

type Props = {
  action: (previous: TimetableFormState, formData: FormData) => Promise<TimetableFormState>;
  nights: number;
  initialRows: TimetableRowValues[];
};

const initialState: TimetableFormState = { message: "" };

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

// 오류가 나면 이 순서로 첫 칸에 초점을 옮깁니다
const fieldOrder: (keyof TimetableRowValues)[] = [
  "dayNo",
  "startTime",
  "endTime",
  "title",
  "description",
];

export function OperatorProgramTimetableForm({ action, nights, initialRows }: Props) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const nextKey = useRef(initialRows.length);
  const [rows, setRows] = useState<Row[]>(() =>
    initialRows.map((row, index) => ({ ...row, key: index })),
  );
  const [clientErrors, setClientErrors] = useState<TimetableRowErrors[] | null>(null);
  // 줄을 더하거나 빼면 서버가 준 줄 번호별 오류가 어긋나므로 숨깁니다
  const [showServerErrors, setShowServerErrors] = useState(true);

  const errors = clientErrors ?? (showServerErrors ? (state.rowErrors ?? []) : []);
  const dayOptions = Array.from({ length: lastDayNo(nights) }, (_, index) => index + 1);

  function updateRow(key: number, name: keyof TimetableRowValues, value: string) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, [name]: value } : row)));
    setClientErrors((current) =>
      current
        ? current.map((rowErrors, index) =>
            rows[index]?.key === key ? { ...rowErrors, [name]: undefined } : rowErrors,
          )
        : current,
    );
  }

  function addRow() {
    const last = rows.at(-1);
    setRows((current) => [
      ...current,
      {
        key: nextKey.current++,
        dayNo: last?.dayNo ?? "1",
        startTime: last?.endTime ?? "",
        endTime: "",
        title: "",
        description: "",
      },
    ]);
    setClientErrors(null);
    setShowServerErrors(false);
  }

  function removeRow(key: number) {
    setRows((current) => current.filter((row) => row.key !== key));
    setClientErrors(null);
    setShowServerErrors(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;

    const nextErrors = validateTimetable(rows, nights);
    setClientErrors(nextErrors);
    if (nextErrors) {
      const index = nextErrors.findIndex((rowErrors) => Object.keys(rowErrors).length > 0);
      const field = fieldOrder.find((name) => nextErrors[index]?.[name]);
      form.querySelector<HTMLElement>(`#timetable-${rows[index]?.key}-${field}`)?.focus();
      return;
    }

    if (rows.length === 0 && initialRows.length > 0) {
      if (!window.confirm("일정표를 모두 비울까요?")) return;
    }

    setShowServerErrors(true);
    if (!pending) {
      startTransition(() => formAction(new FormData(form)));
    }
  }

  const payload = JSON.stringify(
    rows.map(({ dayNo, startTime, endTime, title, description }) => ({
      dayNo,
      startTime,
      endTime,
      title,
      description,
    })),
  );

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6 min-w-0 space-y-4">
      <input type="hidden" name="timetable" value={payload} />

      <div>
        <h1 className="text-2xl font-bold">일정표 수정</h1>
        <p className="mt-2 text-sm break-keep text-zinc-600">
          모든 회차에 같은 일정표가 보여요. {nights === 0 ? "당일" : `${nights}박`}이라{" "}
          {lastDayNo(nights)}일차까지 넣을 수 있고, 최대 {TIMETABLE_MAX_ROWS}줄이에요. 저장하면
          순서는 일차 → 시작 시각 순으로 정리돼요.
        </p>
      </div>

      {state.message && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm break-keep text-red-800">
          {state.message}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 px-4 py-6 text-center text-sm break-keep text-zinc-600">
          일정표가 비어 있어요. 이대로 저장하면 일정표가 없는 프로그램이 돼요.
        </p>
      ) : (
        <ol className="space-y-4">
          {rows.map((row, index) => {
            const rowErrors = errors[index] ?? {};
            const id = (name: keyof TimetableRowValues) => `timetable-${row.key}-${name}`;
            const fieldProps = (name: keyof TimetableRowValues) => ({
              id: id(name),
              "aria-invalid": Boolean(rowErrors[name]),
              "aria-describedby": rowErrors[name] ? `${id(name)}-error` : undefined,
              className: inputClassName,
            });
            const errorText = (name: keyof TimetableRowValues) =>
              rowErrors[name] && (
                <p
                  id={`${id(name)}-error`}
                  role="alert"
                  className="text-sm break-keep text-red-700"
                >
                  {rowErrors[name]}
                </p>
              );

            return (
              <li
                key={row.key}
                className="relative min-w-0 rounded-xl border border-zinc-200 bg-white p-4"
              >
                <button
                  type="button"
                  onClick={() => removeRow(row.key)}
                  disabled={pending}
                  className="absolute top-3 right-3 rounded-md border border-zinc-400 px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
                >
                  {index + 1}번째 줄 지우기
                </button>
                <fieldset className="min-w-0">
                  <legend className="pr-36 text-sm font-semibold text-zinc-900">
                    {index + 1}번째 줄
                  </legend>

                  <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-3">
                    <div className="min-w-0 space-y-2">
                      <label
                        htmlFor={id("dayNo")}
                        className="block text-sm font-medium text-zinc-700"
                      >
                        일차
                      </label>
                      <select
                        {...fieldProps("dayNo")}
                        value={row.dayNo}
                        onChange={(event) => updateRow(row.key, "dayNo", event.target.value)}
                      >
                        {dayOptions.map((day) => (
                          <option key={day} value={String(day)}>
                            {day}일차
                          </option>
                        ))}
                      </select>
                      {errorText("dayNo")}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <label
                        htmlFor={id("startTime")}
                        className="block text-sm font-medium text-zinc-700"
                      >
                        시작 시각
                      </label>
                      <input
                        {...fieldProps("startTime")}
                        type="time"
                        value={row.startTime}
                        onChange={(event) => updateRow(row.key, "startTime", event.target.value)}
                      />
                      {errorText("startTime")}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <label
                        htmlFor={id("endTime")}
                        className="block text-sm font-medium text-zinc-700"
                      >
                        끝 시각
                      </label>
                      <input
                        {...fieldProps("endTime")}
                        type="time"
                        value={row.endTime}
                        onChange={(event) => updateRow(row.key, "endTime", event.target.value)}
                      />
                      {errorText("endTime")}
                    </div>
                  </div>

                  <div className="mt-3 min-w-0 space-y-2">
                    <label
                      htmlFor={id("title")}
                      className="block text-sm font-medium text-zinc-700"
                    >
                      활동 이름
                    </label>
                    <input
                      {...fieldProps("title")}
                      type="text"
                      maxLength={TIMETABLE_TITLE_MAX}
                      placeholder="예: 새벽 예불"
                      value={row.title}
                      onChange={(event) => updateRow(row.key, "title", event.target.value)}
                    />
                    {errorText("title")}
                  </div>

                  <div className="mt-3 min-w-0 space-y-2">
                    <label
                      htmlFor={id("description")}
                      className="block text-sm font-medium text-zinc-700"
                    >
                      설명 (선택)
                    </label>
                    <textarea
                      {...fieldProps("description")}
                      rows={2}
                      maxLength={TIMETABLE_DESCRIPTION_MAX}
                      value={row.description}
                      onChange={(event) => updateRow(row.key, "description", event.target.value)}
                    />
                    {errorText("description")}
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={addRow}
          disabled={pending || rows.length >= TIMETABLE_MAX_ROWS}
          className="rounded-md border border-emerald-800 px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
        >
          줄 추가 ({rows.length} / {TIMETABLE_MAX_ROWS})
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
        >
          {pending ? "저장 중…" : "일정표 저장"}
        </button>
      </div>
    </form>
  );
}
