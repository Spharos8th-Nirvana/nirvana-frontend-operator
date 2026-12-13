import "server-only";

import { ApiError, serverApiRequest } from "@/services/api/server-api-client";

/**
 * 사찰 직원·역할 권한 (Member 서비스). 사찰 대표(OWNER)만 쓸 수 있고, 아니면 403입니다.
 * - 직원 목록·추가: GET·POST /api/v1/temple-staff/{templeUuid}
 * - 역할 변경: PATCH /api/v1/temple-staff/{templeUuid}/{operatorUuid}/role
 * - 직원 삭제: DELETE /api/v1/temple-staff/{templeUuid}/{operatorUuid} (직원 로그인 계정도 함께 지워짐)
 * - 역할 권한: GET /api/v1/temple-staff/{templeUuid}/role-permissions, PATCH .../{role}
 * 직원 목록 응답에는 이름·이메일이 없습니다. [백엔드 요청]
 */

type OperatorSession = { accessToken: string };

/** 대표가 다룰 수 있는 역할. 새 직원은 수습(TRAINEE)으로 등록됩니다 */
export const STAFF_ROLES = ["MANAGER", "STAFF", "TRAINEE"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** 권한을 바꿀 수 있는 역할. 수습은 보기 전용으로 고정입니다 */
export const EDITABLE_PERMISSION_ROLES = ["MANAGER", "STAFF"] as const;
export type EditablePermissionRole = (typeof EDITABLE_PERMISSION_ROLES)[number];

/** 한 번에 불러올 직원 수 (백엔드 최대 100) */
const STAFF_PAGE_SIZE = 100;

export type StaffFailure = "unauthorized" | "forbidden" | "not-found" | "unavailable";

export type StaffMember = { operatorUuid: string; role: StaffRole; createdAt: string };

export type StaffListResult =
  { kind: "ok"; staff: StaffMember[]; totalElements: number } | { kind: StaffFailure };

export type CreateStaffFailure = StaffFailure | "invalid" | "email-used" | "already-assigned";

export type RolePermission = { role: StaffRole; permissions: Record<string, boolean> };

export type RolePermissionListResult =
  { kind: "ok"; roles: RolePermission[] } | { kind: StaffFailure };

type ApiEnvelope = { success?: unknown; data?: unknown } | null;

function requestInit(session: OperatorSession, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.accessToken}`);
  return { ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000) };
}

function jsonInit(session: OperatorSession, method: string, body: unknown): RequestInit {
  return requestInit(session, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const staffPath = (templeUuid: string) => `/api/v1/temple-staff/${encodeURIComponent(templeUuid)}`;
const memberPath = (templeUuid: string, operatorUuid: string) =>
  `${staffPath(templeUuid)}/${encodeURIComponent(operatorUuid)}`;
const permissionsPath = (templeUuid: string) => `${staffPath(templeUuid)}/role-permissions`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const isStaffRole = (value: unknown): value is StaffRole =>
  typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);

/** 공통 실패 분류. 서버 오류는 상태와 코드만 남깁니다 */
function toFailure(error: unknown, label: string): StaffFailure {
  if (!(error instanceof ApiError)) return "unavailable";
  if (error.status === 401) return "unauthorized";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "not-found";
  if (error.status >= 500) {
    console.error(`[temple-staff] ${label} 실패`, {
      status: error.status,
      code: error.code ?? "UNKNOWN",
    });
  }
  return "unavailable";
}

function toStaffMember(value: unknown): StaffMember | null {
  if (!isRecord(value)) return null;
  const { operatorUuid, role, createdAt } = value;
  if (typeof operatorUuid !== "string" || !isStaffRole(role)) return null;
  return { operatorUuid, role, createdAt: typeof createdAt === "string" ? createdAt : "" };
}

/** 직원 목록 (대표 본인은 빠짐, 최대 100명) */
export async function getStaff(
  session: OperatorSession,
  templeUuid: string,
): Promise<StaffListResult> {
  const query = new URLSearchParams({ page: "0", size: String(STAFF_PAGE_SIZE) });
  try {
    const response = await serverApiRequest<ApiEnvelope>(
      `${staffPath(templeUuid)}?${query}`,
      requestInit(session),
    );
    const data = response?.success === true && isRecord(response.data) ? response.data : null;
    if (!data || !Array.isArray(data.items)) return { kind: "unavailable" };
    const staff = data.items.map(toStaffMember).filter((item) => item !== null);
    const total = typeof data.totalElements === "number" ? data.totalElements : staff.length;
    return { kind: "ok", staff, totalElements: total };
  } catch (error) {
    return { kind: toFailure(error, "직원 목록 조회") };
  }
}

/** 직원 추가: Auth에 직원 로그인 계정을 만들고 수습(TRAINEE)으로 등록합니다 */
export async function createStaff(
  session: OperatorSession,
  templeUuid: string,
  values: { email: string; password: string; name: string },
): Promise<{ kind: "ok" } | { kind: CreateStaffFailure }> {
  try {
    await serverApiRequest<unknown>(staffPath(templeUuid), jsonInit(session, "POST", values));
    return { kind: "ok" };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 400) return { kind: "invalid" };
      if (error.status === 409 && error.code === "EMAIL_ALREADY_USED") {
        return { kind: "email-used" };
      }
      if (error.status === 409 && error.code === "STAFF_ALREADY_ASSIGNED") {
        return { kind: "already-assigned" };
      }
    }
    return { kind: toFailure(error, "직원 추가") };
  }
}

/** 직원 역할 변경 */
export async function changeStaffRole(
  session: OperatorSession,
  templeUuid: string,
  operatorUuid: string,
  role: StaffRole,
): Promise<{ kind: "ok" } | { kind: StaffFailure | "invalid" }> {
  try {
    await serverApiRequest<unknown>(
      `${memberPath(templeUuid, operatorUuid)}/role`,
      jsonInit(session, "PATCH", { role }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return { kind: "invalid" };
    return { kind: toFailure(error, "직원 역할 변경") };
  }
}

/** 직원 삭제 (직원 로그인 계정도 함께 지워집니다) */
export async function removeStaff(
  session: OperatorSession,
  templeUuid: string,
  operatorUuid: string,
): Promise<{ kind: "ok" } | { kind: StaffFailure }> {
  try {
    await serverApiRequest<unknown>(
      memberPath(templeUuid, operatorUuid),
      requestInit(session, { method: "DELETE" }),
    );
    return { kind: "ok" };
  } catch (error) {
    return { kind: toFailure(error, "직원 삭제") };
  }
}

/** 역할별 권한 표 */
export async function getRolePermissions(
  session: OperatorSession,
  templeUuid: string,
): Promise<RolePermissionListResult> {
  try {
    const response = await serverApiRequest<ApiEnvelope>(
      permissionsPath(templeUuid),
      requestInit(session),
    );
    const data = response?.success === true && isRecord(response.data) ? response.data : null;
    if (!data || !Array.isArray(data.items)) return { kind: "unavailable" };
    const roles = data.items.flatMap((item): RolePermission[] => {
      if (!isRecord(item) || !isStaffRole(item.role) || !isRecord(item.permissions)) return [];
      const permissions = Object.fromEntries(
        Object.entries(item.permissions).filter(
          (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
        ),
      );
      return [{ role: item.role, permissions }];
    });
    return { kind: "ok", roles };
  } catch (error) {
    return { kind: toFailure(error, "역할 권한 조회") };
  }
}

/** 역할 권한 수정: 보낸 권한만 바뀝니다 (매니저·직원만) */
export async function updateRolePermissions(
  session: OperatorSession,
  templeUuid: string,
  role: EditablePermissionRole,
  changes: Record<string, boolean>,
): Promise<{ kind: "ok" } | { kind: StaffFailure | "invalid" }> {
  try {
    await serverApiRequest<unknown>(
      `${permissionsPath(templeUuid)}/${role}`,
      jsonInit(session, "PATCH", { permissions: changes }),
    );
    return { kind: "ok" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return { kind: "invalid" };
    return { kind: toFailure(error, "역할 권한 수정") };
  }
}
