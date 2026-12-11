import Link from "next/link";

import type {
  MyTemple,
  MyTempleResult,
  Region,
  TempleStatus,
} from "@/features/operator/api/operator-temple-api";

export const templeStatusLabels: Record<TempleStatus, string> = {
  PREPARING: "준비 중",
  ACTIVE: "운영 중",
  INACTIVE: "운영 쉼",
  CLOSED: "운영 종료",
};

const registrationTypeLabels = { BUSINESS: "사업자 등록번호", UNIQUE_NUMBER: "고유번호" } as const;

export const templeNotices: Record<Exclude<MyTempleResult["kind"], "ok">, string> = {
  "not-registered": "아직 등록된 사찰이 없어요.",
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "이 계정은 사찰 정보를 볼 권한이 없어요.",
  unavailable: "사찰 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

/** 123-45-67890 형태로 보여 줍니다 (사업자 등록번호·고유번호 모두 10자리) */
function formatRegistrationNumber(value: string) {
  return /^\d{10}$/.test(value)
    ? `${value.slice(0, 3)}-${value.slice(3, 5)}-${value.slice(5)}`
    : value;
}

export function regionName(code: string, regions: Region[] | null) {
  return regions?.find((region) => region.code === code)?.name ?? code;
}

/** 대시보드용 짧은 요약 */
export function OperatorTempleSummary({
  result,
  regions,
}: Readonly<{ result: MyTempleResult; regions: Region[] | null }>) {
  return (
    <section
      aria-labelledby="operator-temple-title"
      className="mt-6 max-w-md rounded-xl border border-zinc-200 bg-white p-5"
    >
      <h2 id="operator-temple-title" className="font-semibold text-zinc-900">
        내 사찰
      </h2>
      {result.kind === "ok" ? (
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="font-medium text-zinc-600">사찰 이름</dt>
            <dd className="wrap-anywhere">{result.temple.name}</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-600">주소</dt>
            <dd className="wrap-anywhere">
              [{regionName(result.temple.region, regions)}] {result.temple.address}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-600">운영 상태</dt>
            <dd>{templeStatusLabels[result.temple.status]}</dd>
          </div>
        </dl>
      ) : (
        <p role="status" className="mt-3 text-sm break-keep text-zinc-700">
          {templeNotices[result.kind]}
        </p>
      )}
      {(result.kind === "ok" || result.kind === "not-registered") && (
        <Link
          href="/temple"
          className="mt-4 inline-block text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          {result.kind === "ok" ? "사찰 설정 보기" : "사찰 등록하기"}
        </Link>
      )}
    </section>
  );
}

function Row({ label, value }: Readonly<{ label: string; value: string | null }>) {
  return (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-zinc-600">{label}</dt>
      <dd className="text-base whitespace-pre-line wrap-anywhere text-zinc-900">{value || "—"}</dd>
    </div>
  );
}

/** 사찰 설정 화면의 사찰 정보 (수정은 /temple/edit) */
export function OperatorTempleInfo({
  temple,
  regions,
}: Readonly<{ temple: MyTemple; regions: Region[] | null }>) {
  return (
    <section
      aria-labelledby="temple-info-title"
      className="mt-6 rounded-xl border border-zinc-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="temple-info-title" className="font-semibold text-zinc-900">
          사찰 정보
        </h2>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-900">
            {templeStatusLabels[temple.status]}
          </span>
          <Link
            href="/temple/edit"
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            정보 수정
          </Link>
        </div>
      </div>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        <Row label="사찰 이름" value={temple.name} />
        <Row label="지역" value={regionName(temple.region, regions)} />
        <Row label="우편번호" value={temple.postalCode} />
        <Row label="연락처" value={temple.contactNumber} />
        <div className="sm:col-span-2">
          <Row
            label="주소"
            value={[temple.address, temple.addressDetail].filter(Boolean).join(" ")}
          />
        </div>
        <div className="sm:col-span-2">
          <Row label="사찰 소개" value={temple.introduction} />
        </div>
        <div className="sm:col-span-2">
          <Row label="시설" value={temple.facilities} />
        </div>
        <Row
          label="동시 수용 인원"
          value={temple.maxConcurrentCapacity === null ? null : `${temple.maxConcurrentCapacity}명`}
        />
        <Row
          label={
            temple.business ? registrationTypeLabels[temple.business.registrationType] : "등록번호"
          }
          value={
            temple.business ? formatRegistrationNumber(temple.business.registrationNumber) : null
          }
        />
      </dl>
      <p className="mt-4 text-sm break-keep text-zinc-600">
        등록번호는 관리자 승인 값이라 바꿀 수 없어요.
      </p>
    </section>
  );
}
