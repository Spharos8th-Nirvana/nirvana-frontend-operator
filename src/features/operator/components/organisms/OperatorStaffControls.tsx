"use client";

import { useId, useState, useTransition } from "react";

import type { StaffRole } from "@/features/operator/api/operator-temple-staff-api";
import { changeRoleAction, removeStaffAction } from "@/features/operator/temple-staff/actions";
import { staffRoleLabels } from "@/features/operator/temple-staff/staff-form";

const errorClassName = "mt-2 rounded-md bg-red-50 px-3 py-2 text-sm break-keep text-red-800";
const roleOptions: StaffRole[] = ["MANAGER", "STAFF", "TRAINEE"];

/** 직원 한 줄의 역할 변경·삭제 */
export function OperatorStaffControls({
  operatorUuid,
  role,
  label,
}: {
  operatorUuid: string;
  role: StaffRole;
  /** 확인 창에 보여 줄 직원 이름표 (예: "직원 1 · 수습") */
  label: string;
}) {
  const selectId = useId();
  const [nextRole, setNextRole] = useState<StaffRole>(role);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function handleChangeRole() {
    if (nextRole === role) return;
    if (
      !window.confirm(
        `${label}의 역할을 ${staffRoleLabels[nextRole]}(으)로 바꿀까요?\n\n바꾼 역할의 권한은 다음 요청부터 바로 적용돼요.`,
      )
    ) {
      return;
    }
    setMessage("");
    startTransition(async () => {
      // 성공하면 서버가 목록 화면으로 다시 보냅니다. 돌아온 값이 있으면 실패예요
      const result = await changeRoleAction(operatorUuid, nextRole);
      setMessage(result.message);
    });
  }

  function handleRemove() {
    if (
      !window.confirm(
        `${label}을(를) 삭제할까요?\n\n이 직원의 로그인 계정도 함께 삭제되고 되돌릴 수 없어요.`,
      )
    ) {
      return;
    }
    setMessage("");
    startTransition(async () => {
      const result = await removeStaffAction(operatorUuid);
      setMessage(result.message);
    });
  }

  return (
    <div className="flex flex-col items-end">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <label htmlFor={selectId} className="sr-only">
          {label} 역할
        </label>
        <select
          id={selectId}
          value={nextRole}
          onChange={(event) => setNextRole(event.target.value as StaffRole)}
          disabled={pending}
          className="rounded-md border border-zinc-400 bg-white px-2.5 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
        >
          {roleOptions.map((option) => (
            <option key={option} value={option}>
              {staffRoleLabels[option]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleChangeRole}
          disabled={pending || nextRole === role}
          className="rounded-md border border-zinc-400 px-3 py-1.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-50"
        >
          역할 변경
        </button>
        <button
          type="button"
          onClick={handleRemove}
          disabled={pending}
          className="rounded-md border border-red-700 px-3 py-1.5 text-sm font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
        >
          {pending ? "처리 중…" : "삭제"}
        </button>
      </div>
      {message && (
        <p role="alert" className={errorClassName}>
          {message}
        </p>
      )}
    </div>
  );
}
