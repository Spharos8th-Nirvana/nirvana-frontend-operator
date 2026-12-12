import Link from "next/link";

import { logoutOperator } from "@/features/operator/auth/actions";

import { OperatorNotificationBell } from "./OperatorNotificationBell";

export function OperatorHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-sm font-semibold text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800"
        >
          <span className="tracking-wider">NIRVANA</span>
          <span className="ml-2 text-sm text-zinc-700">사찰 운영자</span>
        </Link>
        <div className="flex items-center gap-2">
          <OperatorNotificationBell />
          <form action={logoutOperator}>
            <button
              type="submit"
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium whitespace-nowrap hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              로그아웃
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
