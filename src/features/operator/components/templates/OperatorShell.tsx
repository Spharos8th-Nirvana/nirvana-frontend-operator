import type { ReactNode } from "react";

import { OperatorHeader } from "../organisms/OperatorHeader";
import { OperatorIdentity, loadIdentity } from "../organisms/OperatorIdentity";
import { OperatorNavigation } from "../organisms/OperatorNavigation";

export async function OperatorShell({ children }: Readonly<{ children: ReactNode }>) {
  // 직원·권한 메뉴는 사찰 대표에게만 보입니다 (화면과 백엔드도 다시 확인합니다)
  const showStaffMenu = (await loadIdentity())?.isOwner === true;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#operator-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:outline-2 focus:outline-emerald-800"
      >
        본문 바로가기
      </a>
      <OperatorHeader />
      <div className="border-b border-zinc-200 bg-white px-4 py-2 md:hidden">
        <details>
          <summary className="w-fit cursor-pointer rounded-sm px-2 py-2 text-sm font-semibold text-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
            운영자 메뉴
          </summary>
          <div className="space-y-3 pt-1 pb-2">
            <OperatorIdentity />
            <OperatorNavigation showStaffMenu={showStaffMenu} />
          </div>
        </details>
      </div>
      <div className="grid min-w-0 flex-1 md:grid-cols-[13rem_minmax(0,1fr)]">
        <aside className="hidden space-y-4 border-r border-zinc-200 bg-white p-4 md:block">
          {/* 어느 사찰 운영자인지 → 메뉴 */}
          <OperatorIdentity />
          <OperatorNavigation showStaffMenu={showStaffMenu} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
