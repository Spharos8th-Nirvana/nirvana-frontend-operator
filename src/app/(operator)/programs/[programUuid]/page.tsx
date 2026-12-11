import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getMyProgram, getMySchedules } from "@/features/operator/api/operator-schedule-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorProgramDeleteControl } from "@/features/operator/components/organisms/OperatorProgramDeleteControl";
import { OperatorProgramImageManager } from "@/features/operator/components/organisms/OperatorProgramImageManager";
import { OperatorProgramStatusControl } from "@/features/operator/components/organisms/OperatorProgramStatusControl";
import { OperatorProgramTimetableSummary } from "@/features/operator/components/organisms/OperatorProgramTimetableSummary";
import { OperatorScheduleCreateForm } from "@/features/operator/components/organisms/OperatorScheduleCreateForm";
import { OperatorScheduleList } from "@/features/operator/components/organisms/OperatorScheduleList";
import { programCategories } from "@/features/operator/program/program-form";

export const metadata: Metadata = { title: "프로그램 상세 · 사찰 운영자" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 오늘 날짜(한국 시간) "YYYY-MM-DD"
function todayInSeoul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
}

const programErrorMessages = {
  "not-found": "프로그램을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 프로그램을 볼 권한이 없어요.",
  unavailable: "프로그램을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

// 회차 입실일로 고를 수 있는 첫날: 오늘과 프로그램 시작일 중 늦은 날
function minDate(programStartDate: string | null, today: string) {
  return programStartDate && programStartDate > today ? programStartDate : today;
}

type Params = { programUuid: string };
type SearchParams = {
  scheduleCreated?: string;
  skipped?: string;
  updated?: string;
  timetableSaved?: string;
  deleteResult?: string;
};

// 등록 뒤 돌아온 주소(?scheduleCreated=N&skipped=M)로 안내 문구를 만듭니다
function scheduleCreatedMessage({ scheduleCreated, skipped }: SearchParams) {
  if (!scheduleCreated || !/^\d{1,3}$/.test(scheduleCreated)) return null;
  const created = Number(scheduleCreated);
  const skippedCount = skipped && /^\d{1,3}$/.test(skipped) ? Number(skipped) : 0;
  const skippedText =
    skippedCount > 0
      ? ` 이미 같은 시작 시각 회차가 있거나 지난 날 ${skippedCount}개는 건너뛰었어요.`
      : "";
  if (created === 0) return `새로 만든 회차가 없어요.${skippedText}`;
  return `회차 ${created}개를 등록했어요.${skippedText}`;
}

export default async function OperatorProgramDetailPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<Params>; searchParams: Promise<SearchParams> }>) {
  const { programUuid } = await params;
  if (!UUID_PATTERN.test(programUuid)) notFound();

  const session = await requireOperatorSession();
  const query = await searchParams;
  const today = todayInSeoul();
  const createdMessage = scheduleCreatedMessage(query);

  const [programResult, scheduleResult] = await Promise.all([
    getMyProgram(session, programUuid),
    getMySchedules(session, programUuid, today),
  ]);

  return (
    <main
      id="operator-main"
      tabIndex={-1}
      className="mx-auto w-full max-w-5xl min-w-0 px-4 py-8 sm:px-8"
    >
      <Link href="/programs" className="text-sm font-medium text-emerald-900 underline">
        ← 프로그램 목록
      </Link>

      {programResult.kind !== "ok" ? (
        <p
          role="status"
          className="mt-5 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          {programErrorMessages[programResult.kind]}
        </p>
      ) : (
        <>
          <div className="mt-4 flex min-w-0 flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-zinc-600">
                {programCategories.find((item) => item.value === programResult.program.category)
                  ?.label ?? "프로그램"}
              </p>
              <h1 className="mt-1 text-2xl font-bold break-words">{programResult.program.name}</h1>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
                {programResult.program.status === "ACTIVE" ? "판매 중" : "판매 중지"}
              </span>
              <Link
                href={`/programs/${programResult.program.programUuid}/edit`}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                정보 수정
              </Link>
            </div>
          </div>

          {query.updated === "1" && (
            <p
              role="status"
              className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900"
            >
              프로그램 정보를 저장했어요.
            </p>
          )}

          {query.deleteResult === "suspended" && (
            <p
              role="status"
              className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
            >
              예약 이력이 있거나 판매를 시작한 지 7일이 지나 지우지 않고 판매 중지로 바꿨어요.
            </p>
          )}

          <dl className="mt-4 grid min-w-0 gap-x-6 gap-y-2 rounded-lg border border-zinc-200 bg-white p-4 text-sm sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-zinc-600">숙박</dt>
              <dd className="font-medium text-zinc-900">
                {programResult.program.nights === 0 ? "당일" : `${programResult.program.nights}박`}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-zinc-600">운영 기간</dt>
              <dd className="font-medium text-zinc-900">
                {programResult.program.startDate ?? "시작일 없음"}
                {" ~ "}
                {programResult.program.endDate ?? "종료일 없음"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-zinc-600">사진</dt>
              <dd className="font-medium text-zinc-900">{programResult.program.images.length}장</dd>
            </div>
          </dl>

          <OperatorProgramStatusControl
            programUuid={programResult.program.programUuid}
            status={programResult.program.status}
            imageCount={programResult.program.images.length}
            adminSuspended={programResult.program.adminSuspended}
          />

          {programResult.program.adminSuspended && (
            <p
              role="status"
              className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
            >
              관리자가 이 프로그램의 판매를 멈췄어요. 자세한 내용은 관리자에게 문의해 주세요.
            </p>
          )}

          {createdMessage && (
            <p
              role="status"
              className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900"
            >
              {createdMessage}
            </p>
          )}
          <OperatorProgramImageManager
            programUuid={programResult.program.programUuid}
            images={programResult.program.images}
          />

          <OperatorProgramTimetableSummary
            programUuid={programResult.program.programUuid}
            timetables={programResult.program.timetables}
            saved={query.timetableSaved === "1"}
          />

          <section aria-labelledby="schedule-list-title" className="mt-8">
            <h2 id="schedule-list-title" className="text-lg font-semibold text-zinc-900">
              다가오는 회차
            </h2>
            <p className="mt-1 text-sm break-keep text-zinc-600">
              오늘({today}) 이후에 시작하는 회차예요.
            </p>

            {scheduleResult.kind === "ok" ? (
              <OperatorScheduleList
                programUuid={programResult.program.programUuid}
                schedules={scheduleResult.schedules}
                totalElements={scheduleResult.totalElements}
                nights={programResult.program.nights}
                minDate={minDate(programResult.program.startDate, today)}
                maxDate={programResult.program.endDate}
              />
            ) : (
              <p
                role="status"
                className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
              >
                {scheduleResult.kind === "unauthorized"
                  ? "로그인이 끝났어요. 다시 로그인해 주세요."
                  : scheduleResult.kind === "forbidden"
                    ? "회차 목록을 볼 권한이 없어요."
                    : "회차 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요."}
              </p>
            )}
          </section>

          <OperatorScheduleCreateForm
            programUuid={programResult.program.programUuid}
            nights={programResult.program.nights}
            minDate={minDate(programResult.program.startDate, today)}
            maxDate={programResult.program.endDate}
          />

          <OperatorProgramDeleteControl
            programUuid={programResult.program.programUuid}
            programName={programResult.program.name}
            upcomingScheduleCount={
              scheduleResult.kind === "ok" ? scheduleResult.totalElements : null
            }
          />
        </>
      )}
    </main>
  );
}
