import Link from "next/link";

import type { ProgramTimetableItem } from "@/features/operator/api/operator-schedule-api";

type Props = {
  programUuid: string;
  timetables: ProgramTimetableItem[];
  saved: boolean;
};

/** 프로그램 상세의 일정표 (읽기 전용). 고치기는 일정표 수정 화면에서 합니다 */
export function OperatorProgramTimetableSummary({ programUuid, timetables, saved }: Props) {
  // 서버가 일차 → 시작 시각 순으로 주므로 그대로 일차별로 묶습니다
  const days = new Map<number, ProgramTimetableItem[]>();
  for (const row of timetables) {
    days.set(row.dayNo, [...(days.get(row.dayNo) ?? []), row]);
  }

  return (
    <section
      aria-labelledby="timetable-title"
      className="mt-6 rounded-xl border border-zinc-200 bg-white p-5"
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="timetable-title" className="font-semibold text-zinc-900">
            일정표
          </h2>
          <p className="mt-1 text-sm break-keep text-zinc-600">모든 회차에 같은 일정표가 보여요.</p>
        </div>
        <Link
          href={`/programs/${programUuid}/timetable`}
          className="shrink-0 rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
        >
          일정표 수정
        </Link>
      </div>

      {saved && (
        <p
          role="status"
          className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900"
        >
          일정표를 저장했어요.
        </p>
      )}

      {timetables.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-zinc-300 px-4 py-6 text-center text-sm break-keep text-zinc-600">
          아직 일정표가 없어요.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {[...days].map(([dayNo, rows]) => (
            <div key={dayNo} className="min-w-0">
              <h3 className="text-sm font-semibold text-zinc-900">{dayNo}일차</h3>
              <ul className="mt-2 divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                {rows.map((row, index) => (
                  <li
                    key={`${index}-${row.startTime}`}
                    className="flex min-w-0 gap-3 px-3 py-2 text-sm"
                  >
                    <span className="shrink-0 font-medium text-zinc-700 tabular-nums">
                      {row.startTime} ~ {row.endTime}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium break-words text-zinc-900">
                        {row.title}
                      </span>
                      {row.description && (
                        <span className="block break-words whitespace-pre-line text-zinc-600">
                          {row.description}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
