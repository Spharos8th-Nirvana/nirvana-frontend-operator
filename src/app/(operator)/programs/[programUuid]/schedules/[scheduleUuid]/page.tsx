import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getScheduleRoster } from "@/features/operator/api/operator-schedule-roster-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorScheduleRoster } from "@/features/operator/components/organisms/OperatorScheduleRoster";

export const metadata: Metadata = { title: "회차 참가자 명단 · 사찰 운영자" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const errorMessages = {
  "not-found": "회차를 찾을 수 없어요. 프로그램 상세에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 회차의 명단을 볼 권한이 없어요. 사찰 대표 운영자에게 문의해 주세요.",
  unavailable: "명단을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

type Params = { programUuid: string; scheduleUuid: string };

export default async function OperatorScheduleRosterPage({
  params,
}: Readonly<{ params: Promise<Params> }>) {
  const { programUuid, scheduleUuid } = await params;
  if (!UUID_PATTERN.test(programUuid) || !UUID_PATTERN.test(scheduleUuid)) notFound();

  const session = await requireOperatorSession();
  const result = await getScheduleRoster(session, scheduleUuid);

  return (
    <main
      id="operator-main"
      tabIndex={-1}
      className="mx-auto w-full max-w-4xl min-w-0 px-4 py-8 sm:px-8"
    >
      <Link
        href={`/programs/${programUuid}`}
        className="text-sm font-medium text-emerald-900 underline underline-offset-2"
      >
        ← 프로그램 상세
      </Link>
      <h1 className="mt-3 text-2xl font-bold">회차 참가자 명단</h1>

      {result.kind === "ok" ? (
        <OperatorScheduleRoster roster={result.roster} />
      ) : (
        <p
          role="status"
          className="mt-5 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          {errorMessages[result.kind]}
        </p>
      )}
    </main>
  );
}
