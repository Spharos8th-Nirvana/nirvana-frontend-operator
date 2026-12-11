"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";

import {
  saveCancellationPolicy,
  type PolicyFormState,
} from "@/features/operator/cancellation-policy/actions";
import {
  POLICY_LIMITS,
  describeRule,
  validatePolicyRules,
  type PolicyRule,
} from "@/features/operator/cancellation-policy/policy-form";

type Row = { key: number; deadlineDaysBefore: string; refundRate: string };

const initialState: PolicyFormState = { message: "" };

const inputClassName =
  "w-full min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-invalid:border-red-700";
const smallButtonClassName =
  "rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium whitespace-nowrap text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-50";

/** 입력 한 줄이 완성된 숫자면 미리보기 문장, 아니면 null */
function previewOf(row: Row): string | null {
  const result = validatePolicyRules([row]);
  return result.ok ? describeRule(result.rules[0]) : null;
}

export function OperatorCancellationPolicyForm({
  rules,
}: Readonly<{ rules: PolicyRule[] | null }>) {
  const [state, action, pending] = useActionState(saveCancellationPolicy, initialState);
  const [rows, setRows] = useState<Row[]>(() =>
    rules && rules.length > 0
      ? rules.map((rule, index) => ({
          key: index,
          deadlineDaysBefore: String(rule.deadlineDaysBefore),
          refundRate: String(rule.refundRate),
        }))
      : [{ key: 0, deadlineDaysBefore: "", refundRate: "" }],
  );
  const [clientErrors, setClientErrors] = useState<(string | undefined)[] | null>(null);
  const [clientMessage, setClientMessage] = useState("");

  const rowErrors = clientErrors ?? state.rowErrors ?? [];
  const message = clientErrors ? clientMessage : state.message;

  function updateRow(key: number, field: "deadlineDaysBefore" | "refundRate", value: string) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
    setClientErrors(null);
  }

  function addRow() {
    // 새 줄 번호(key)는 지금 있는 가장 큰 번호 + 1
    setRows((current) =>
      current.length < POLICY_LIMITS.rulesMax
        ? [
            ...current,
            {
              key: Math.max(-1, ...current.map((row) => row.key)) + 1,
              deadlineDaysBefore: "",
              refundRate: "",
            },
          ]
        : current,
    );
    setClientErrors(null);
  }

  function removeRow(key: number) {
    setRows((current) => (current.length > 1 ? current.filter((row) => row.key !== key) : current));
    setClientErrors(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = validatePolicyRules(rows);
    if (!result.ok) {
      setClientErrors(result.rowErrors.length > 0 ? result.rowErrors : []);
      setClientMessage(result.message);
      return;
    }

    setClientErrors(null);
    const formData = new FormData(event.currentTarget);
    if (!pending) {
      startTransition(() => action(formData));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
      <ul className="space-y-3">
        {rows.map((row, index) => {
          const error = rowErrors[index];
          const errorId = `policy-row-${row.key}-error`;
          const preview = previewOf(row);

          return (
            <li key={row.key} className="rounded-lg border border-zinc-200 p-3 sm:p-4">
              <div className="grid min-w-0 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div className="min-w-0 space-y-2">
                  <label
                    htmlFor={`policy-days-${row.key}`}
                    className="block text-sm font-medium text-zinc-700"
                  >
                    이용 며칠 전까지 (0 = 당일)
                  </label>
                  <input
                    id={`policy-days-${row.key}`}
                    name="deadlineDaysBefore"
                    type="number"
                    min={POLICY_LIMITS.deadlineDaysMin}
                    step="1"
                    inputMode="numeric"
                    required
                    value={row.deadlineDaysBefore}
                    onChange={(event) =>
                      updateRow(row.key, "deadlineDaysBefore", event.target.value)
                    }
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    className={inputClassName}
                  />
                </div>

                <div className="min-w-0 space-y-2">
                  <label
                    htmlFor={`policy-rate-${row.key}`}
                    className="block text-sm font-medium text-zinc-700"
                  >
                    환불 비율 (%)
                  </label>
                  <input
                    id={`policy-rate-${row.key}`}
                    name="refundRate"
                    type="number"
                    min={POLICY_LIMITS.refundRateMin}
                    max={POLICY_LIMITS.refundRateMax}
                    step="1"
                    inputMode="numeric"
                    required
                    value={row.refundRate}
                    onChange={(event) => updateRow(row.key, "refundRate", event.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    className={inputClassName}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => removeRow(row.key)}
                  disabled={rows.length <= 1 || pending}
                  aria-label={`${index + 1}번째 구간 삭제`}
                  className={smallButtonClassName}
                >
                  삭제
                </button>
              </div>

              {error ? (
                <p id={errorId} role="alert" className="mt-2 text-sm break-keep text-red-700">
                  {error}
                </p>
              ) : (
                preview && <p className="mt-2 text-sm break-keep text-zinc-600">{preview}</p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <button
            type="button"
            onClick={addRow}
            disabled={rows.length >= POLICY_LIMITS.rulesMax || pending}
            className={smallButtonClassName}
          >
            구간 추가 ({rows.length}/{POLICY_LIMITS.rulesMax})
          </button>
          {rows.length === 1 && (
            <p className="text-sm break-keep text-zinc-600">
              구간은 1개 이상 있어야 해서 마지막 구간은 지울 수 없어요. 값을 고쳐서 저장해 주세요.
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-3">
          {message && (
            <p role="alert" className="text-sm break-keep text-red-700">
              {message}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
          >
            {pending ? "저장 중…" : "취소 규정 저장"}
          </button>
        </div>
      </div>
    </form>
  );
}
