import type { Metadata } from "next";

import { getMyTemple, getRegions } from "@/features/operator/api/operator-temple-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorTempleCreateForm } from "@/features/operator/components/organisms/OperatorTempleCreateForm";
import {
  OperatorTempleInfo,
  templeNotices,
} from "@/features/operator/components/organisms/OperatorTempleInfo";

export const metadata: Metadata = { title: "사찰 설정 · 사찰 운영자" };

export default async function OperatorTemplePage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ registered?: string }> }>) {
  const session = await requireOperatorSession();
  const [templeResult, regions, { registered }] = await Promise.all([
    getMyTemple(session),
    getRegions(),
    searchParams,
  ]);

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-bold">사찰 설정</h1>

      {templeResult.kind === "ok" && (
        <>
          {registered === "1" && (
            <p
              role="status"
              className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900"
            >
              사찰을 등록했어요. 지금은 준비 중 상태예요.
            </p>
          )}
          <OperatorTempleInfo temple={templeResult.temple} regions={regions} />
        </>
      )}

      {templeResult.kind === "not-registered" &&
        (regions ? (
          <OperatorTempleCreateForm regions={regions} />
        ) : (
          <p role="status" className="mt-4 text-sm text-zinc-700">
            지역 목록을 불러오지 못해 지금은 등록할 수 없어요. 잠시 후 다시 시도해 주세요.
          </p>
        ))}

      {templeResult.kind !== "ok" && templeResult.kind !== "not-registered" && (
        <p role="status" className="mt-4 text-sm text-zinc-700">
          {templeNotices[templeResult.kind]}
        </p>
      )}
    </main>
  );
}
