import type { getOperatorAccount } from "@/features/operator/api/operator-account-api";

const statusLabels = new Map([
  ["ACTIVE", "활성"],
  ["INACTIVE", "비활성"],
  ["SUSPENDED", "이용 제한"],
  ["PENDING_APPROVAL", "가입 승인 대기"],
]);

const notices = {
  unauthorized: "세션을 확인할 수 없습니다. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "이 계정은 운영자 정보를 조회할 권한이 없습니다.",
  unavailable: "계정 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
};

export function OperatorAccountSummary({
  result,
}: Readonly<{ result: Awaited<ReturnType<typeof getOperatorAccount>> }>) {
  if (result.kind !== "ok") {
    return (
      <p role="status" className="mt-3 text-sm text-zinc-700">
        {notices[result.kind]}
      </p>
    );
  }

  const { name, email, status } = result.account;

  return (
    <section
      aria-labelledby="operator-account-title"
      className="mt-6 max-w-md rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="operator-account-title" className="font-semibold text-zinc-900">
        내 계정 정보
      </h2>
      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="font-medium text-zinc-600">이름</dt>
          <dd className="wrap-anywhere">{name}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-600">이메일</dt>
          <dd className="wrap-anywhere">{email}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-600">계정 상태</dt>
          <dd>{statusLabels.get(status) ?? status}</dd>
        </div>
      </dl>
    </section>
  );
}
