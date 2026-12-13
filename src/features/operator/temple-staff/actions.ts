"use server";

/**
 * 직원 추가·역할 변경·삭제, 역할 권한 저장
 * - 사찰 UUID는 화면에서 받지 않고, 로그인한 운영자의 사찰을 서버에서 다시 찾습니다
 * - 대표(OWNER)인지는 백엔드가 최종 확인합니다 (아니면 403)
 */
import { revalidatePath } from "next/cache";
import { RedirectType, redirect } from "next/navigation";

import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import {
  EDITABLE_PERMISSION_ROLES,
  STAFF_ROLES,
  changeStaffRole,
  createStaff,
  removeStaff,
  updateRolePermissions,
  type CreateStaffFailure,
  type EditablePermissionRole,
  type StaffRole,
} from "@/features/operator/api/operator-temple-staff-api";
import { getOperatorSession } from "@/features/operator/auth/session";

import { permissionCodes, validateStaffForm, type StaffFormErrors } from "./staff-form";

export type StaffFormState = { message: string; errors?: StaffFormErrors };
export type StaffActionResult = { ok: false; message: string };
export type PermissionFormState = { message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const failureMessages: Record<CreateStaffFailure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  "email-used": "이미 사용 중인 이메일이에요.",
  "already-assigned": "이미 다른 사찰에 소속된 운영자예요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "직원·권한 관리는 사찰 대표 운영자만 할 수 있어요.",
  "not-found": "직원을 찾을 수 없어요. 이미 삭제됐을 수 있어요.",
  unavailable: "지금은 처리할 수 없어요. 잠시 후 다시 시도해 주세요.",
};

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");
const isStaffRole = (value: unknown): value is StaffRole =>
  typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
const isEditableRole = (value: unknown): value is EditablePermissionRole =>
  typeof value === "string" && (EDITABLE_PERMISSION_ROLES as readonly string[]).includes(value);

async function sessionAndTemple() {
  const session = await getOperatorSession();
  if (!session) return { ok: false, error: failureMessages.unauthorized } as const;
  const templeResult = await getMyTemple(session);
  if (templeResult.kind === "not-registered" || templeResult.kind === "forbidden") {
    return { ok: false, error: failureMessages.forbidden } as const;
  }
  if (templeResult.kind !== "ok") {
    return {
      ok: false,
      error: "사찰 정보를 확인하지 못했어요. 새로고침 후 다시 시도해 주세요.",
    } as const;
  }
  return { ok: true, session, templeUuid: templeResult.temple.templeUuid } as const;
}

/** 직원 추가 (수습으로 등록됩니다) */
export async function addStaff(
  _previous: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const values = {
    email: text(formData.get("email")),
    password: text(formData.get("password")),
    name: text(formData.get("name")),
  };
  const errors = validateStaffForm(values);
  if (Object.keys(errors).length > 0) {
    return { message: "입력한 내용을 다시 확인해 주세요.", errors };
  }

  const context = await sessionAndTemple();
  if (!context.ok) return { message: context.error };

  const result = await createStaff(context.session, context.templeUuid, {
    email: values.email.trim(),
    password: values.password,
    name: values.name.trim(),
  });
  if (result.kind === "email-used" || result.kind === "already-assigned") {
    return {
      message: failureMessages[result.kind],
      errors: { email: failureMessages[result.kind] },
    };
  }
  if (result.kind !== "ok") return { message: failureMessages[result.kind] };

  revalidatePath("/staff");
  redirect("/staff?added=1", RedirectType.replace);
}

/** 직원 역할 변경 */
export async function changeRoleAction(
  operatorUuid: string,
  role: string,
): Promise<StaffActionResult> {
  if (typeof operatorUuid !== "string" || !UUID_PATTERN.test(operatorUuid)) {
    return { ok: false, message: failureMessages["not-found"] };
  }
  if (!isStaffRole(role)) return { ok: false, message: failureMessages.invalid };

  const context = await sessionAndTemple();
  if (!context.ok) return { ok: false, message: context.error };

  const result = await changeStaffRole(context.session, context.templeUuid, operatorUuid, role);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath("/staff");
  redirect("/staff?changed=1", RedirectType.replace);
}

/** 직원 삭제 (직원 로그인 계정도 함께 지워집니다) */
export async function removeStaffAction(operatorUuid: string): Promise<StaffActionResult> {
  if (typeof operatorUuid !== "string" || !UUID_PATTERN.test(operatorUuid)) {
    return { ok: false, message: failureMessages["not-found"] };
  }

  const context = await sessionAndTemple();
  if (!context.ok) return { ok: false, message: context.error };

  const result = await removeStaff(context.session, context.templeUuid, operatorUuid);
  if (result.kind !== "ok") return { ok: false, message: failureMessages[result.kind] };

  revalidatePath("/staff");
  redirect("/staff?removed=1", RedirectType.replace);
}

/**
 * 역할 권한 저장. 화면은 바뀐 칸만 "역할.권한이름" = "true" | "false"로 보냅니다.
 * 역할마다 바뀐 권한만 모아 한 번씩 보냅니다.
 */
export async function saveRolePermissions(
  _previous: PermissionFormState,
  formData: FormData,
): Promise<PermissionFormState> {
  const changes = new Map<EditablePermissionRole, Record<string, boolean>>();
  for (const [key, value] of formData.entries()) {
    const [role, code, ...rest] = key.split(".");
    if (rest.length > 0 || !isEditableRole(role) || !permissionCodes.includes(code ?? "")) {
      continue;
    }
    if (value !== "true" && value !== "false") continue;
    changes.set(role, { ...changes.get(role), [code]: value === "true" });
  }
  if (changes.size === 0) return { message: "바뀐 권한이 없어요." };

  const context = await sessionAndTemple();
  if (!context.ok) return { message: context.error };

  for (const [role, roleChanges] of changes) {
    const result = await updateRolePermissions(
      context.session,
      context.templeUuid,
      role,
      roleChanges,
    );
    if (result.kind !== "ok") return { message: failureMessages[result.kind] };
  }

  revalidatePath("/staff/permissions");
  redirect("/staff/permissions?saved=1", RedirectType.replace);
}
