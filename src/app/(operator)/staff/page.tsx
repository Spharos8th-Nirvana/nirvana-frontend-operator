import type { Metadata } from "next";
import Link from "next/link";

import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { getStaff, type StaffFailure } from "@/features/operator/api/operator-temple-staff-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorStaffAddForm } from "@/features/operator/components/organisms/OperatorStaffAddForm";
import { OperatorStaffControls } from "@/features/operator/components/organisms/OperatorStaffControls";
import { templeNotices } from "@/features/operator/components/organisms/OperatorTempleInfo";
import {
  staffRoleDescriptions,
  staffRoleLabels,
} from "@/features/operator/temple-staff/staff-form";

export const metadata: Metadata = { title: "직원·권한 · 사찰 운영자" };

const failureNotices: Record<StaffFailure, string> = {
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "직원·권한 관리는 사찰 대표 운영자만 할 수 있어요.",
  "not-found": "사찰을 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  unavailable: "직원 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

const doneNotices: Record<string, string> = {
  added: "직원을 추가했어요. 수습으로 시작해요.",
  changed: "역할을 바꿨어요.",
  removed: "직원을 삭제했어요.",
};

const noticeClassName = "mt-4 text-sm break-keep text-zinc-700";
const successClassName =
  "mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900";

/** 등록 시각(UTC) → 한국 날짜 "2026.12.13" */
function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}.${part("month")}.${part("day")}`;
}

type Props = {
  searchParams: Promise<{ added?: string; changed?: string; removed?: string }>;
};

export default async function OperatorStaffPage({ searchParams }: Props) {
  const session = await requireOperatorSession();
  const params = await searchParams;
  const done = Object.keys(doneNotices).find((key) => params[key as keyof typeof params] === "1");

  const templeResult = await getMyTemple(session);
  const templeUuid = templeResult.kind === "ok" ? templeResult.temple.templeUuid : null;
  const staffResult = templeUuid ? await getStaff(session, templeUuid) : null;

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">직원·권한</h1>
          <p className="mt-2 text-sm break-keep text-zinc-600">
            사찰 직원을 추가하고 역할을 정해요. 역할마다 할 수 있는 일은 권한 표에서 바꿔요.
          </p>
        </div>
        {staffResult?.kind === "ok" && (
          <Link
            href="/staff/permissions"
            className="rounded-md border border-zinc-400 px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
            역할별 권한 표
          </Link>
        )}
      </div>

      {done && (
        <p role="status" className={successClassName}>
          {doneNotices[done]}
        </p>
      )}

      {templeResult.kind !== "ok" && (
        <p role="status" className={noticeClassName}>
          {templeResult.kind === "not-registered"
            ? "직원·권한 관리는 사찰 대표 운영자만 할 수 있어요."
            : templeNotices[templeResult.kind]}
        </p>
      )}

      {staffResult && staffResult.kind !== "ok" && (
        <p role="status" className={noticeClassName}>
          {failureNotices[staffResult.kind]}
        </p>
      )}

      {staffResult?.kind === "ok" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-labelledby="staff-list-title">
            <h2 id="staff-list-title" className="font-semibold text-zinc-900">
              직원 {staffResult.totalElements}명
            </h2>
            <p className="mt-1 text-xs break-keep text-zinc-500">
              지금은 직원 이름·이메일을 불러올 수 없어 등록 순서와 역할로 보여 줘요.
            </p>
            {staffResult.staff.length === 0 ? (
              <p className="mt-3 rounded-xl border border-zinc-200 bg-white px-5 py-10 text-center text-sm text-zinc-600">
                아직 추가한 직원이 없어요.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
                {staffResult.staff.map((member, index) => {
                  const label = `직원 ${index + 1} · ${staffRoleLabels[member.role]}`;
                  return (
                    <li
                      key={member.operatorUuid}
                      className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-medium text-zinc-900">
                          직원 {index + 1}
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                            {staffRoleLabels[member.role]}
                          </span>
                        </p>
                        <p className="mt-1 text-xs break-keep text-zinc-500">
                          {[
                            member.createdAt && `${formatDate(member.createdAt)} 등록`,
                            staffRoleDescriptions[member.role],
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <OperatorStaffControls
                        operatorUuid={member.operatorUuid}
                        role={member.role}
                        label={label}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <OperatorStaffAddForm />
        </div>
      )}
    </main>
  );
}
