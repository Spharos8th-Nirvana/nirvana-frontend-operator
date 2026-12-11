import Link from "next/link";

import type {
  ScheduleItem,
  ScheduleProgress,
  ScheduleStatus,
} from "@/features/operator/api/operator-schedule-api";
import { OperatorScheduleItemControls } from "./OperatorScheduleItemControls";

const statusLabels: Record<ScheduleStatus, string> = {
  ACTIVE: "판매 중",
  SUSPENDED: "판매 중지",
  INACTIVE: "닫힘",
};

const progressLabels: Record<ScheduleProgress, string> = {
  UPCOMING: "예정",
  IN_PROGRESS: "진행 중",
  ENDED: "끝남",
};

type Props = {
  programUuid: string;
  schedules: ScheduleItem[];
  totalElements: number;
  nights: number;
  minDate: string;
  maxDate: string | null;
};

export function OperatorScheduleList({
  programUuid,
  schedules,
  totalElements,
  nights,
  minDate,
  maxDate,
}: Props) {
  if (schedules.length === 0) {
    return (
      <p className="mt-4 rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm break-keep text-zinc-600">
        아직 열린 회차가 없어요. 아래에서 첫 회차를 등록해 보세요.
      </p>
    );
  }

  return (
    <>
      <ul className="mt-4 grid min-w-0 gap-3">
        {schedules.map((schedule) => {
          const sameDay = schedule.operationStartDate === schedule.operationEndDate;

          return (
            <li
              key={schedule.scheduleUuid}
              className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-lg border border-zinc-200 bg-white p-4"
            >
              <div className="min-w-0">
                <p className="font-semibold text-zinc-900">
                  {schedule.operationStartDate}
                  {sameDay ? "" : ` ~ ${schedule.operationEndDate}`}
                </p>
                <p className="mt-1 text-sm text-zinc-700">
                  {schedule.startTime.slice(0, 5)} ~ {schedule.endTime.slice(0, 5)}
                  {" · "}정원 {schedule.maxCapacity.toLocaleString("ko-KR")}명
                </p>
                <Link
                  href={`/programs/${programUuid}/schedules/${schedule.scheduleUuid}`}
                  className="mt-2 inline-block text-sm font-medium text-emerald-900 underline underline-offset-2"
                >
                  참가자 명단
                </Link>
              </div>

              <div className="flex shrink-0 gap-2">
                {schedule.progress && (
                  <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
                    {progressLabels[schedule.progress]}
                  </span>
                )}
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    schedule.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-900"
                      : "bg-zinc-100 text-zinc-700"
                  }`}
                >
                  {statusLabels[schedule.status]}
                </span>
              </div>

              <OperatorScheduleItemControls
                programUuid={programUuid}
                schedule={schedule}
                nights={nights}
                minDate={minDate}
                maxDate={maxDate}
              />
            </li>
          );
        })}
      </ul>

      {totalElements > schedules.length && (
        <p className="mt-3 text-sm break-keep text-zinc-600">
          회차가 많아 앞의 {schedules.length}개만 보여요. (전체 {totalElements}개)
        </p>
      )}
    </>
  );
}
