import type { Metadata } from "next";

import { getOperatorAccount } from "@/features/operator/api/operator-account-api";
import { OperatorAccountSummary } from "@/features/operator/components/organisms/OperatorAccountSummary";
import { requireOperatorSession } from "@/features/operator/auth/session";

export const metadata: Metadata = { title: "사찰 운영자" };

export default async function OperatorHomePage() {
  const session = await requireOperatorSession();
  const accountResult = await getOperatorAccount(session);

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-bold">대시보드</h1>
      <div id="operator-account" tabIndex={-1}>
        <OperatorAccountSummary result={accountResult} />
      </div>
    </main>
  );
}
