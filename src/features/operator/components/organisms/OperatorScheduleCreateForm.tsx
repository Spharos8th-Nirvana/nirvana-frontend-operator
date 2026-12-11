"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { registerSchedule, type ScheduleFormState } from "@/features/operator/schedule/actions";
import {
  addDays,
  scheduleFieldNames,
  validateScheduleForm,
  type ScheduleFormErrors,
  type ScheduleFormValues,
} from "@/features/operator/schedule/schedule-form";

const initialState: ScheduleFormState = { message: "" };

const labels: Record<keyof ScheduleFormValues, string> = {
  operationStartDate: "입실일",
  startTime: "시작 시각",
  endTime: "끝 시각",
  maxCapacity: "정원",
};

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";

type FieldProps = {
  name: keyof ScheduleFormValues;
  error?: string;
  hint?: string;
  children: (props: {
    id: string;
    name: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
};

function Field({ name, error, hint, children }: FieldProps) {
  const id = `schedule-${name}`;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");

  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-700">
        {labels[name]}
      </label>

      {children({
        id,
        name,
        className: inputClassName,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy || undefined,
      })}

      {hint && (
        <p id={`${id}-hint`} className="text-sm break-keep text-zinc-600">
          {hint}
        </p>
      )}

      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm break-keep text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type Props = {
  programUuid: string;
  nights: number;
  minDate: string;
  maxDate: string | null;
};

export function OperatorScheduleCreateForm({ programUuid, nights, minDate, maxDate }: Props) {
  const [state, action, pending] = useActionState(registerSchedule, initialState);
  const [clientErrors, setClientErrors] = useState<ScheduleFormErrors>({});
  const [startDate, setStartDate] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const hasClientErrors = Object.values(clientErrors).some(Boolean);
  const errors = hasClientErrors ? clientErrors : (state.errors ?? {});

  useEffect(() => {
    const firstInvalidField = scheduleFieldNames.find((name) => state.errors?.[name]);

    if (firstInvalidField) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalidField}"]`)?.focus();
    }
  }, [state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = Object.fromEntries(
      scheduleFieldNames.map((name) => [name, String(formData.get(name) ?? "")]),
    ) as ScheduleFormValues;

    const nextErrors = validateScheduleForm(values, nights);
    setClientErrors(nextErrors);

    const firstInvalidField = scheduleFieldNames.find((name) => nextErrors[name]);

    if (firstInvalidField) {
      form.querySelector<HTMLElement>(`[name="${firstInvalidField}"]`)?.focus();
      return;
    }

    if (!pending) {
      startTransition(() => action(formData));
    }
  }

  const clearError = (name: keyof ScheduleFormValues) => () => {
    setClientErrors((current) => ({ ...current, [name]: undefined }));
  };

  const endDateText =
    nights === 0
      ? "당일 회차예요. 입실일에 끝나요."
      : startDate
        ? `퇴실일은 ${addDays(startDate, nights)}이에요. (${nights}박)`
        : `퇴실일은 입실일 + ${nights}박으로 자동 계산돼요.`;

  return (
    <section
      aria-labelledby="schedule-create-title"
      className="mt-8 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6"
    >
      <h2 id="schedule-create-title" className="text-lg font-semibold text-zinc-900">
        회차 등록
      </h2>
      <p className="mt-1 text-sm break-keep text-zinc-600">
        새 회차는 판매 중 상태로 만들어져요. 같은 시간대 회차 정원의 합은 사찰 동시 수용 인원을 넘을
        수 없어요.
      </p>

      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="mt-5 grid min-w-0 gap-4 sm:grid-cols-2"
      >
        <input type="hidden" name="programUuid" value={programUuid} />

        <Field name="operationStartDate" error={errors.operationStartDate} hint={endDateText}>
          {(props) => (
            <input
              {...props}
              type="date"
              required
              min={minDate}
              max={maxDate ?? undefined}
              onChange={(event) => {
                setStartDate(event.currentTarget.value);
                clearError("operationStartDate")();
              }}
            />
          )}
        </Field>

        <Field name="maxCapacity" error={errors.maxCapacity}>
          {(props) => (
            <input
              {...props}
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              required
              onChange={clearError("maxCapacity")}
            />
          )}
        </Field>

        <Field name="startTime" error={errors.startTime}>
          {(props) => <input {...props} type="time" required onChange={clearError("startTime")} />}
        </Field>

        <Field name="endTime" error={errors.endTime}>
          {(props) => <input {...props} type="time" required onChange={clearError("endTime")} />}
        </Field>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-3 sm:col-span-2">
          {state.message && !state.errors && !hasClientErrors && (
            <p role="alert" className="text-sm break-keep text-red-700">
              {state.message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {pending ? "등록 중…" : "회차 등록"}
          </button>
        </div>
      </form>
    </section>
  );
}
