import type { CancellationPolicyResult } from "@/features/operator/api/operator-cancellation-policy-api";
import { describeRule } from "@/features/operator/cancellation-policy/policy-form";

import { OperatorCancellationPolicyForm } from "./OperatorCancellationPolicyForm";

const policyNotices: Record<
  Exclude<CancellationPolicyResult["kind"], "ok" | "not-registered">,
  string
> = {
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "이 계정은 취소 규정을 볼 권한이 없어요.",
  unavailable: "취소 규정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

/** 사찰 설정 화면의 취소·환불 규정 (조회 + 저장) */
export function OperatorCancellationPolicySection({
  result,
}: Readonly<{ result: CancellationPolicyResult }>) {
  return (
    <section
      aria-labelledby="cancellation-policy-title"
      className="mt-6 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="cancellation-policy-title" className="font-semibold text-zinc-900">
          취소·환불 규정
        </h2>
        {result.kind === "ok" && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-900">
            {result.policy.versionNo}번째 규정 적용 중
          </span>
        )}
      </div>

      <p className="mt-2 text-sm break-keep text-zinc-600">
        이용일 기준으로 며칠 전까지 취소하면 몇 %를 돌려줄지 정해요. 저장하면 새 규정이 바로
        적용되고, 이미 받은 예약은 예약할 때의 규정을 따라요.
      </p>

      {result.kind === "ok" && (
        <ul className="mt-4 space-y-1 text-sm text-zinc-900">
          {result.policy.rules.map((rule) => (
            <li key={rule.deadlineDaysBefore}>· {describeRule(rule)}</li>
          ))}
        </ul>
      )}

      {result.kind === "not-registered" && (
        <p
          role="status"
          className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm break-keep text-amber-900"
        >
          아직 취소 규정이 없어요. 프로그램을 등록하려면 취소 규정을 먼저 저장해 주세요.
        </p>
      )}

      {result.kind === "ok" || result.kind === "not-registered" ? (
        <OperatorCancellationPolicyForm rules={result.kind === "ok" ? result.policy.rules : null} />
      ) : (
        <p role="status" className="mt-4 text-sm break-keep text-zinc-700">
          {policyNotices[result.kind]}
        </p>
      )}
    </section>
  );
}
