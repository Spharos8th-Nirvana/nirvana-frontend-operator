import Link from "next/link";

import type { ProgramSummary } from "@/features/operator/api/operator-program-api";

const categories: Record<string, string> = {
  TEMPLE_STAY: "템플스테이",
  TEMPLE_FOOD: "사찰 음식",
  MINDFULNESS: "마음챙김",
  SEON_MUDO: "선무도",
  OTHER: "그 밖의 수행",
};

const money = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;

type Props = {
  programs: ProgramSummary[];
  page: number;
  totalPages: number;
  status: string;
  keyword: string;
};

export function OperatorProgramList({ programs, page, totalPages, status, keyword }: Props) {
  function pageUrl(nextPage: number) {
    const query = new URLSearchParams({ page: String(nextPage) });

    if (status) query.set("status", status);
    if (keyword) query.set("keyword", keyword);

    return `/programs?${query}`;
  }

  return (
    <>
      <form action="/programs" className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
        <label className="sr-only" htmlFor="program-keyword">
          프로그램 이름 검색
        </label>
        <input
          id="program-keyword"
          name="keyword"
          defaultValue={keyword}
          maxLength={50}
          placeholder="프로그램 이름 검색"
          className="min-w-0 rounded-md border border-zinc-400 px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-emerald-800"
        />

        <label className="sr-only" htmlFor="program-status">
          프로그램 상태
        </label>
        <select
          id="program-status"
          name="status"
          defaultValue={status}
          className="min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-emerald-800"
        >
          <option value="">모든 상태</option>
          <option value="ACTIVE">판매 중</option>
          <option value="SUSPENDED">판매 중지</option>
        </select>

        <button
          type="submit"
          className="shrink-0 rounded-md border border-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-emerald-900 hover:bg-emerald-50"
        >
          검색
        </button>
      </form>

      {programs.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm break-keep text-zinc-600">
          아직 등록한 프로그램이 없어요. 아래에서 첫 프로그램을 등록해 보세요.
        </p>
      ) : (
        <ul className="mt-5 grid min-w-0 gap-3">
          {programs.map((program) => (
            <li
              key={program.programUuid}
              className="min-w-0 rounded-lg border border-zinc-200 bg-white p-4"
            >
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-zinc-600">
                    {categories[program.category] ?? "프로그램"}
                    {" · "}
                    {program.templeName ?? "사찰"}
                    {program.region ? ` · ${program.region}` : ""}
                  </p>
                  <h2 className="mt-1 break-words font-semibold text-zinc-900">
                    <Link
                      href={`/programs/${program.programUuid}`}
                      className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-800"
                    >
                      {program.name}
                    </Link>
                  </h2>
                </div>

                <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
                  {program.status === "ACTIVE" ? "판매 중" : "판매 중지"}
                </span>
              </div>

              <p className="mt-3 text-sm text-zinc-700">
                성인 {money(program.adultPrice)}
                {" · "}
                청소년 {money(program.youthPrice)}
                {program.nights !== null ? ` · ${program.nights}박` : ""}
              </p>

              {program.languageSupport !== null && (
                <p className="mt-1 text-sm text-zinc-600">
                  외국어 지원: {program.languageSupport ? "가능" : "없음"}
                </p>
              )}

              <Link
                href={`/programs/${program.programUuid}`}
                className="mt-3 inline-block rounded-md border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              >
                회차 관리 →
              </Link>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="프로그램 목록 페이지"
          className="mt-5 flex flex-wrap items-center justify-between gap-3"
        >
          <Link
            aria-disabled={page <= 0}
            tabIndex={page <= 0 ? -1 : undefined}
            className={`rounded-md border px-3 py-2 text-sm ${
              page <= 0
                ? "pointer-events-none border-zinc-200 text-zinc-400"
                : "border-zinc-400 text-zinc-800"
            }`}
            href={pageUrl(Math.max(0, page - 1))}
          >
            이전
          </Link>

          <span className="text-sm text-zinc-600">
            {page + 1} / {totalPages}
          </span>

          <Link
            aria-disabled={page + 1 >= totalPages}
            tabIndex={page + 1 >= totalPages ? -1 : undefined}
            className={`rounded-md border px-3 py-2 text-sm ${
              page + 1 >= totalPages
                ? "pointer-events-none border-zinc-200 text-zinc-400"
                : "border-zinc-400 text-zinc-800"
            }`}
            href={pageUrl(Math.min(totalPages - 1, page + 1))}
          >
            다음
          </Link>
        </nav>
      )}
    </>
  );
}
