import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getMyProgramForEdit } from "@/features/operator/api/operator-program-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorProgramForm } from "@/features/operator/components/organisms/OperatorProgramForm";
import { editProgram } from "@/features/operator/program/actions";

export const metadata: Metadata = { title: "프로그램 정보 수정 · 사찰 운영자" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const errorMessages = {
  "not-found": "프로그램을 찾을 수 없어요. 목록에서 다시 선택해 주세요.",
  unauthorized: "로그인이 끝났어요. 다시 로그인해 주세요.",
  forbidden: "이 프로그램을 수정할 권한이 없어요.",
  unavailable: "프로그램을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;

export default async function OperatorProgramEditPage({
  params,
}: Readonly<{ params: Promise<{ programUuid: string }> }>) {
  const { programUuid } = await params;
  if (!UUID_PATTERN.test(programUuid)) notFound();

  const session = await requireOperatorSession();
  const result = await getMyProgramForEdit(session, programUuid);

  return (
    <main
      id="operator-main"
      tabIndex={-1}
      className="mx-auto w-full max-w-5xl min-w-0 px-4 py-8 sm:px-8"
    >
      <Link
        href={`/programs/${programUuid}`}
        className="text-sm font-medium text-emerald-900 underline"
      >
        ← 프로그램 상세
      </Link>

      {result.kind === "ok" ? (
        <OperatorProgramForm
          edit={{
            action: editProgram.bind(null, programUuid),
            initialValues: result.values,
          }}
        />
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
