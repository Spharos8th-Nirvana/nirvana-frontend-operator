import type { Metadata } from "next";
import Link from "next/link";

import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import {
  getRolePermissions,
  type StaffFailure,
} from "@/features/operator/api/operator-temple-staff-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorRolePermissionForm } from "@/features/operator/components/organisms/OperatorRolePermissionForm";
import { templeNotices } from "@/features/operator/components/organisms/OperatorTempleInfo";

export const metadata: Metadata = { title: "역할별 권한 · 사찰 운영자" };

const failureNotices: Record<StaffFailure, string> = {
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "직원·권한 관리는 사찰 대표 운영자만 할 수 있어요.",
  "not-found": "권한 표를 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  unavailable: "권한 표를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

const noticeClassName = "mt-4 text-sm break-keep text-zinc-700";

type Props = { searchParams: Promise<{ saved?: string }> };

export default async function OperatorRolePermissionsPage({ searchParams }: Props) {
  const session = await requireOperatorSession();
  const { saved } = await searchParams;

  const templeResult = await getMyTemple(session);
  const templeUuid = templeResult.kind === "ok" ? templeResult.temple.templeUuid : null;
  const permissionResult = templeUuid ? await getRolePermissions(session, templeUuid) : null;

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <Link
        href="/staff"
        className="text-sm font-medium text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
      >
        ← 직원·권한
      </Link>
      <h1 className="mt-3 text-2xl font-bold">역할별 권한</h1>
      <p className="mt-2 text-sm break-keep text-zinc-600">
        매니저와 직원이 할 수 있는 일을 정해요. 수습은 보기만 할 수 있고 바꿀 수 없어요. 사찰 정보
        수정·직원 관리는 대표만 할 수 있어요.
      </p>

      {saved === "1" && (
        <p
          role="status"
          className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900"
        >
          권한을 저장했어요. 다음 요청부터 바로 적용돼요.
        </p>
      )}

      {templeResult.kind !== "ok" && (
        <p role="status" className={noticeClassName}>
          {templeResult.kind === "not-registered"
            ? "직원·권한 관리는 사찰 대표 운영자만 할 수 있어요."
            : templeNotices[templeResult.kind]}
        </p>
      )}

      {permissionResult && permissionResult.kind !== "ok" && (
        <p role="status" className={noticeClassName}>
          {failureNotices[permissionResult.kind]}
        </p>
      )}

      {permissionResult?.kind === "ok" && (
        <div className="mt-6">
          {/* 저장 뒤 새 값으로 다시 그리도록, 받은 권한이 바뀌면 폼을 새로 만듭니다 */}
          <OperatorRolePermissionForm
            key={JSON.stringify(permissionResult.roles)}
            roles={permissionResult.roles}
          />
        </div>
      )}
    </main>
  );
}
