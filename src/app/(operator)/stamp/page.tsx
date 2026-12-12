import type { Metadata } from "next";

import {
  getStampDesigns,
  type StampDesignListResult,
} from "@/features/operator/api/operator-stamp-design-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorStampDesignManager } from "@/features/operator/components/organisms/OperatorStampDesignManager";
import { templeNotices } from "@/features/operator/components/organisms/OperatorTempleInfo";

export const metadata: Metadata = { title: "스탬프 도안 · 사찰 운영자" };

const listNotices: Record<Exclude<StampDesignListResult["kind"], "ok">, string> = {
  invalid: "도안 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "스탬프 도안은 사찰 대표 운영자만 관리할 수 있어요.",
  "not-found": "사찰 정보를 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  unavailable: "도안 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

export default async function OperatorStampPage() {
  const session = await requireOperatorSession();
  const templeResult = await getMyTemple(session);
  const listResult =
    templeResult.kind === "ok"
      ? await getStampDesigns(session, templeResult.temple.templeUuid)
      : null;

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-bold">스탬프 도안</h1>
      <p className="mt-2 text-sm break-keep text-zinc-600">
        방문자가 체험을 마치면 &quot;사용 중&quot; 도안으로 패스포트 스탬프가 발급돼요. 사찰마다
        사용 중인 도안은 1개예요.
      </p>

      {templeResult.kind !== "ok" && (
        <p role="status" className="mt-4 text-sm break-keep text-zinc-700">
          {templeResult.kind === "not-registered"
            ? // 백엔드 "내 사찰" 조회가 아직 사찰 등록자(대표 운영자)만 찾아서, 직원 계정도 여기로 옵니다
              "연결된 사찰을 찾지 못했어요. 스탬프 도안은 사찰을 등록한 대표 운영자 계정에서만 관리할 수 있어요."
            : templeNotices[templeResult.kind]}
        </p>
      )}

      {listResult?.kind === "ok" && <OperatorStampDesignManager designs={listResult.designs} />}

      {listResult && listResult.kind !== "ok" && (
        <p role="status" className="mt-4 text-sm break-keep text-zinc-700">
          {listNotices[listResult.kind]}
        </p>
      )}
    </main>
  );
}
