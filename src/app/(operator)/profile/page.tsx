import type { Metadata } from "next";

import { getOperatorAccount } from "@/features/operator/api/operator-account-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import { OperatorAccountSummary } from "@/features/operator/components/organisms/OperatorAccountSummary";
import { OperatorNameForm } from "@/features/operator/components/organisms/OperatorNameForm";
import { OperatorPasswordForm } from "@/features/operator/components/organisms/OperatorPasswordForm";

export const metadata: Metadata = { title: "내 프로필 · 사찰 운영자" };

export default async function OperatorProfilePage() {
  const session = await requireOperatorSession();
  const accountResult = await getOperatorAccount(session);

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-bold">내 프로필</h1>
      {accountResult.kind === "ok" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <OperatorNameForm name={accountResult.account.name} email={accountResult.account.email} />
          <OperatorPasswordForm />
        </div>
      ) : (
        <OperatorAccountSummary result={accountResult} />
      )}
    </main>
  );
}
