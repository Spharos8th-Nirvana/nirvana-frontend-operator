import type { Metadata } from "next";
import Link from "next/link";

import { getMyTemple, getRegions } from "@/features/operator/api/operator-temple-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { templeNotices } from "@/features/operator/components/organisms/OperatorTempleInfo";
import { OperatorTempleForm } from "@/features/operator/components/organisms/OperatorTempleForm";
import { toTempleFormValues } from "@/features/operator/temple/temple-form";

export const metadata: Metadata = { title: "사찰 정보 수정 · 사찰 운영자" };

export default async function OperatorTempleEditPage() {
  const session = await requireOperatorSession();
  const [templeResult, regions] = await Promise.all([getMyTemple(session), getRegions()]);

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <Link href="/temple" className="text-sm font-medium text-emerald-900 underline">
        ← 사찰 설정
      </Link>

      {templeResult.kind !== "ok" ? (
        <p role="status" className="mt-4 text-sm break-keep text-zinc-700">
          {templeNotices[templeResult.kind]}
        </p>
      ) : !regions ? (
        <p role="status" className="mt-4 text-sm break-keep text-zinc-700">
          지역 목록을 불러오지 못해 지금은 수정할 수 없어요. 잠시 후 다시 시도해 주세요.
        </p>
      ) : (
        <OperatorTempleForm
          regions={regions}
          initialValues={toTempleFormValues(templeResult.temple)}
        />
      )}
    </main>
  );
}
