import Image from "next/image";
import { cache } from "react";

import { getOperatorAccount } from "@/features/operator/api/operator-account-api";
import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import { getOperatorSession } from "@/features/operator/auth/session";

/**
 * 메뉴 위 "어느 사찰 운영자인지" 영역: 사찰 대표 사진 + 사찰 이름 + 운영자 이름.
 * - 못 불러오면 그 줄만 빼고, 사찰이 없으면 "연결된 사찰 없음"으로 보여 줍니다
 * - 레이아웃에서 쓰므로 로그인이 없을 때 다른 화면으로 보내지 않습니다 (각 화면이 확인)
 */
// 휴대폰 메뉴와 넓은 화면 메뉴에 한 번씩 그려지므로, 한 요청 안에서는 한 번만 조회합니다
// 메뉴(직원·권한을 보일지)도 같은 결과를 씁니다
export const loadIdentity = cache(async () => {
  const session = await getOperatorSession();
  if (!session) return null;

  const [accountResult, templeResult] = await Promise.all([
    getOperatorAccount(session),
    getMyTemple(session),
  ]);
  const temple = templeResult.kind === "ok" ? templeResult.temple : null;
  return {
    operatorName: accountResult.kind === "ok" ? accountResult.account.name : null,
    templeName: temple?.name ?? null,
    photoUrl: (temple?.images.find((image) => image.representative) ?? temple?.images[0])?.mediaUrl,
    // 내 사찰(/temples/me)은 사찰 대표에게만 찾아집니다
    isOwner: temple !== null,
  };
});

export async function OperatorIdentity() {
  const identity = await loadIdentity();
  if (!identity) return null;
  const { operatorName, templeName, photoUrl } = identity;

  return (
    <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3">
      <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-800 text-white">
        {photoUrl ? (
          <Image src={photoUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
        ) : (
          // 대표 사진이 없으면 사찰 지붕 모양
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 9c3 0 6-2 9-5 3 3 6 5 9 5M5 9v11h14V9M10 20v-5h4v5" />
          </svg>
        )}
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold text-emerald-950">
          {templeName ?? "연결된 사찰 없음"}
        </p>
        {operatorName && <p className="truncate text-xs text-zinc-600">운영자 {operatorName}님</p>}
      </div>
    </div>
  );
}
