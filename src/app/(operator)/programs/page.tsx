import type { Metadata } from "next";

import { getMyPrograms } from "@/features/operator/api/operator-program-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorProgramForm } from "@/features/operator/components/organisms/OperatorProgramForm";
import { OperatorProgramList } from "@/features/operator/components/organisms/OperatorProgramList";

export const metadata: Metadata = { title: "프로그램 · 사찰 운영자" };

type SearchParams = {
  page?: string;
  status?: string;
  keyword?: string;
  registered?: string;
  deleted?: string;
};

export default async function OperatorProgramsPage({
  searchParams,
}: Readonly<{ searchParams: Promise<SearchParams> }>) {
  const session = await requireOperatorSession();
  const params = await searchParams;

  const requestedPage = /^\d+$/.test(params.page ?? "") ? Number(params.page) : 0;
  const page = Math.min(requestedPage, 10_000);
  const status = params.status === "ACTIVE" || params.status === "SUSPENDED" ? params.status : "";
  const keyword = (params.keyword ?? "").slice(0, 50);

  const [templeResult, programResult] = await Promise.all([
    getMyTemple(session),
    getMyPrograms(session, { page, size: 20, status, keyword }),
  ]);

  return (
    <main
      id="operator-main"
      tabIndex={-1}
      className="mx-auto w-full max-w-5xl min-w-0 px-4 py-8 sm:px-8"
    >
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">프로그램</h1>
          <p className="mt-1 text-sm break-keep text-zinc-600">
            프로그램을 살펴보고 새 체험을 등록해요.
          </p>
        </div>

        <a
          href="#program-create-title"
          className="shrink-0 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-900"
        >
          프로그램 등록
        </a>
      </div>

      {params.registered === "1" && (
        <p
          role="status"
          className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900"
        >
          프로그램을 등록했어요. 판매 중지 상태로 저장됐어요. 사진과 회차를 준비한 뒤 판매를 시작할
          수 있어요.
        </p>
      )}

      {params.deleted === "1" && (
        <p
          role="status"
          className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900"
        >
          프로그램을 지웠어요.
        </p>
      )}

      {params.deleted === "check" && (
        <p
          role="status"
          className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          삭제 요청을 처리했어요. 지워졌는지 판매 중지로 바뀌었는지 목록에서 확인해 주세요.
        </p>
      )}

      {programResult.kind === "ok" ? (
        <OperatorProgramList
          programs={programResult.programs}
          page={programResult.page}
          totalPages={programResult.totalPages}
          status={status}
          keyword={keyword}
        />
      ) : (
        <p
          role="status"
          className="mt-5 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          {programResult.kind === "unauthorized"
            ? "로그인이 끝났어요. 다시 로그인해 주세요."
            : programResult.kind === "forbidden"
              ? "프로그램 목록을 볼 권한이 없어요."
              : "프로그램 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요."}
        </p>
      )}

      {templeResult.kind === "ok" ? (
        <OperatorProgramForm />
      ) : (
        <section
          id="program-create-title"
          className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 p-5"
        >
          <h2 className="font-semibold">프로그램 등록</h2>
          <p className="mt-2 text-sm break-keep text-zinc-700">
            사찰 등록이 완료되면 프로그램을 만들 수 있어요. 사찰 정보를 먼저 확인해 주세요.
          </p>
          <a className="mt-3 inline-block font-medium text-emerald-900 underline" href="/temple">
            사찰 설정으로 이동
          </a>
        </section>
      )}
    </main>
  );
}
