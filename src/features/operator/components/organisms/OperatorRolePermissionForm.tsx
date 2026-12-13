"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";

import type { RolePermission, StaffRole } from "@/features/operator/api/operator-temple-staff-api";
import {
  saveRolePermissions,
  type PermissionFormState,
} from "@/features/operator/temple-staff/actions";
import { permissionGroups, staffRoleLabels } from "@/features/operator/temple-staff/staff-form";

const initialState: PermissionFormState = { message: "" };

/** 표에 보여 줄 역할 순서. 매니저·직원만 바꿀 수 있고 수습은 보기 전용입니다 */
const columnRoles: { role: StaffRole; editable: boolean }[] = [
  { role: "MANAGER", editable: true },
  { role: "STAFF", editable: true },
  { role: "TRAINEE", editable: false },
];

type PermissionMap = Partial<Record<StaffRole, Record<string, boolean>>>;

const toMap = (roles: RolePermission[]): PermissionMap =>
  Object.fromEntries(roles.map((item) => [item.role, item.permissions]));

/** 역할별 권한 표. 바꾼 칸만 서버로 보냅니다 */
export function OperatorRolePermissionForm({ roles }: { roles: RolePermission[] }) {
  const [state, action, pending] = useActionState(saveRolePermissions, initialState);
  const [original] = useState<PermissionMap>(() => toMap(roles));
  const [values, setValues] = useState<PermissionMap>(() => toMap(roles));
  const columns = columnRoles.filter(({ role }) => original[role]);

  const changed = columns.flatMap(({ role, editable }) =>
    editable
      ? Object.entries(values[role] ?? {})
          .filter(([code, allowed]) => original[role]?.[code] !== allowed)
          .map(([code, allowed]) => ({ key: `${role}.${code}`, allowed }))
      : [],
  );

  function toggle(role: StaffRole, code: string, allowed: boolean) {
    setValues((current) => ({ ...current, [role]: { ...current[role], [code]: allowed } }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || changed.length === 0) return;
    const formData = new FormData();
    for (const { key, allowed } of changed) formData.set(key, String(allowed));
    startTransition(() => action(formData));
  }

  if (columns.length === 0) {
    return (
      <p className="rounded-xl border border-zinc-200 bg-white px-5 py-10 text-center text-sm text-zinc-600">
        권한 표를 불러오지 못했어요.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[30rem] text-sm">
          <caption className="sr-only">역할별 권한 표</caption>
          <thead className="bg-zinc-50 text-left text-zinc-700">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                권한
              </th>
              {columns.map(({ role, editable }) => (
                <th key={role} scope="col" className="w-24 px-3 py-3 text-center font-semibold">
                  {staffRoleLabels[role]}
                  {!editable && (
                    <span className="block text-xs font-normal text-zinc-500">보기 전용</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          {permissionGroups.map((group) => (
            <tbody key={group.label} className="border-t border-zinc-200">
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={columns.length + 1}
                  className="bg-emerald-50/60 px-4 py-2 text-left text-xs font-semibold text-emerald-900"
                >
                  {group.label}
                </th>
              </tr>
              {group.items.map((item) => (
                <tr key={item.code} className="border-t border-zinc-100">
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-zinc-800">
                    {item.label}
                  </th>
                  {columns.map(({ role, editable }) => {
                    const allowed = values[role]?.[item.code] === true;
                    return (
                      <td key={role} className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${staffRoleLabels[role]} · ${item.label}`}
                          checked={allowed}
                          disabled={!editable || pending}
                          onChange={(event) => toggle(role, item.code, event.target.checked)}
                          className="size-4 accent-emerald-800 disabled:opacity-50"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {state.message && (
          <p role="alert" className="text-sm break-keep text-red-700">
            {state.message}
          </p>
        )}
        <p className="text-sm text-zinc-600" aria-live="polite">
          {changed.length > 0 ? `바꾼 칸 ${changed.length}개` : "바꾼 칸 없음"}
        </p>
        <button
          type="button"
          onClick={() => setValues(original)}
          disabled={pending || changed.length === 0}
          className="rounded-md border border-zinc-400 px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-50"
        >
          되돌리기
        </button>
        <button
          type="submit"
          disabled={pending || changed.length === 0}
          className="rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
        >
          {pending ? "저장하는 중…" : "권한 저장"}
        </button>
      </div>
    </form>
  );
}
