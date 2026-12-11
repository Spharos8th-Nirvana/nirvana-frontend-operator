import type { ScheduleRoster } from "@/features/operator/api/operator-schedule-roster-api";

const typeLabels: Record<string, string> = { ADULT: "성인", YOUTH: "청소년" };
const genderLabels: Record<string, string> = { MALE: "남", FEMALE: "여" };

export function OperatorScheduleRoster({ roster }: { roster: ScheduleRoster }) {
  const { summary, participants } = roster;
  const period =
    summary.startDate && summary.endDate && summary.endDate !== summary.startDate
      ? `${summary.startDate} ~ ${summary.endDate}`
      : (summary.startDate ?? "—");

  return (
    <>
      <section
        aria-labelledby="roster-summary-title"
        className="mt-5 min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
      >
        <h2 id="roster-summary-title" className="font-semibold break-words">
          {summary.programName ?? "프로그램"} · <span className="tabular-nums">{period}</span>
        </h2>
        <dl className="mt-3 grid min-w-0 grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-md bg-zinc-50 px-3 py-2">
            <dt className="text-zinc-600">확정 예약</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">
              {summary.confirmedBookingCount}건
            </dd>
          </div>
          <div className="rounded-md bg-zinc-50 px-3 py-2">
            <dt className="text-zinc-600">참가자</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">
              {summary.participantCount}명
            </dd>
          </div>
          <div className="rounded-md bg-zinc-50 px-3 py-2">
            <dt className="text-zinc-600">성인 · 청소년</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">
              {summary.adultCount} · {summary.youthCount}
            </dd>
          </div>
          <div className="rounded-md bg-zinc-50 px-3 py-2">
            <dt className="text-zinc-600">
              남 · 여{summary.genderUnknownCount > 0 && " · 미입력"}
            </dt>
            <dd className="mt-0.5 font-semibold tabular-nums">
              {summary.maleCount} · {summary.femaleCount}
              {summary.genderUnknownCount > 0 && ` · ${summary.genderUnknownCount}`}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="roster-list-title" className="mt-5 min-w-0">
        <h2 id="roster-list-title" className="font-semibold">
          참가자 명단
        </h2>
        <p className="mt-1 text-sm break-keep text-zinc-600">
          예약 확정 건만 보여요. 현장 운영용이라 이름과 연락처를 가리지 않아요. 화면을 다른 사람에게
          보여 주거나 캡처할 때 주의해 주세요.
        </p>

        {participants.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm break-keep text-zinc-600">
            아직 확정된 참가자가 없어요.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-zinc-200 bg-white">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-zinc-50 text-zinc-600">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    예약번호
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    이름
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    구분
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    나이
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    성별
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    연락처
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {participants.map((participant, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2 text-zinc-600 tabular-nums">
                      {participant.bookingNumber || "—"}
                    </td>
                    <td className="px-3 py-2 text-zinc-900">
                      <span className="break-words">{participant.name || "—"}</span>
                      {participant.representative && (
                        <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                          대표
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{typeLabels[participant.type ?? ""] ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {participant.age === null ? "—" : `${participant.age}세`}
                    </td>
                    <td className="px-3 py-2">{genderLabels[participant.gender ?? ""] ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {participant.phone ? (
                        <a
                          href={`tel:${participant.phone}`}
                          className="underline underline-offset-2"
                        >
                          {participant.phone}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
