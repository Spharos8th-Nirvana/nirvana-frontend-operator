/**
 * 사찰 등록 입력값과 입력 검사. 화면(폼)과 서버 액션이 함께 씁니다.
 * 글자 수 제한은 program-temple CreateTempleRequest(TempleInputLimits)와 같게 맞추고, 최종 검증은 서버가 합니다.
 */

export const TEMPLE_LIMITS = {
  name: 100,
  postalCode: 10,
  address: 255,
  addressDetail: 255,
  contactNumber: 30,
  text: 10000,
} as const;

export type TempleFormValues = {
  name: string;
  region: string;
  postalCode: string;
  address: string;
  addressDetail: string;
  contactNumber: string;
  introduction: string;
  facilities: string;
  maxConcurrentCapacity: string;
};

export type TempleFormErrors = Partial<Record<keyof TempleFormValues, string>>;

export const templeFieldNames: (keyof TempleFormValues)[] = [
  "name",
  "region",
  "postalCode",
  "address",
  "addressDetail",
  "contactNumber",
  "introduction",
  "facilities",
  "maxConcurrentCapacity",
];

function tooLong(value: string, max: number) {
  return [...value].length > max;
}

function lengthMessage(max: number) {
  return `최대 ${max.toLocaleString("ko-KR")}자까지 입력할 수 있어요.`;
}

function required(value: string, emptyMessage: string, max: number): string | undefined {
  if (!value.trim()) return emptyMessage;
  return tooLong(value.trim(), max) ? lengthMessage(max) : undefined;
}

function optional(value: string, max: number): string | undefined {
  return tooLong(value.trim(), max) ? lengthMessage(max) : undefined;
}

export function validateTempleForm(values: TempleFormValues): TempleFormErrors {
  const errors: TempleFormErrors = {
    name: required(values.name, "사찰 이름을 입력해 주세요.", TEMPLE_LIMITS.name),
    region: values.region ? undefined : "지역을 선택해 주세요.",
    postalCode: required(values.postalCode, "우편번호를 입력해 주세요.", TEMPLE_LIMITS.postalCode),
    address: required(values.address, "주소를 입력해 주세요.", TEMPLE_LIMITS.address),
    addressDetail: optional(values.addressDetail, TEMPLE_LIMITS.addressDetail),
    contactNumber: required(
      values.contactNumber,
      "연락처를 입력해 주세요.",
      TEMPLE_LIMITS.contactNumber,
    ),
    introduction: optional(values.introduction, TEMPLE_LIMITS.text),
    facilities: optional(values.facilities, TEMPLE_LIMITS.text),
  };

  const capacity = values.maxConcurrentCapacity.trim();
  if (capacity && (!/^\d+$/.test(capacity) || Number(capacity) < 1)) {
    errors.maxConcurrentCapacity = "동시 수용 인원은 1 이상의 숫자로 입력해 주세요.";
  }

  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => Boolean(message)),
  ) as TempleFormErrors;
}

/** 서버로 보낼 값. 빈 선택 칸은 보내지 않습니다. 사업자 정보는 서버가 승인 건에서 넣습니다. */
export function toCreateTempleBody(values: TempleFormValues) {
  const optionalText = (value: string) => value.trim() || undefined;
  const capacity = values.maxConcurrentCapacity.trim();
  return {
    name: values.name.trim(),
    region: values.region,
    postalCode: values.postalCode.trim(),
    address: values.address.trim(),
    addressDetail: optionalText(values.addressDetail),
    contactNumber: values.contactNumber.trim(),
    introduction: optionalText(values.introduction),
    facilities: optionalText(values.facilities),
    maxConcurrentCapacity: capacity ? Number(capacity) : undefined,
  };
}

/** 서버에서 받은 내 사찰 → 수정 폼 글자 값 (없는 칸은 빈 글자) */
export function toTempleFormValues(temple: {
  name: string;
  region: string;
  postalCode: string;
  address: string;
  addressDetail: string | null;
  contactNumber: string;
  introduction: string | null;
  facilities: string | null;
  maxConcurrentCapacity: number | null;
}): TempleFormValues {
  return {
    name: temple.name,
    region: temple.region,
    postalCode: temple.postalCode,
    address: temple.address,
    addressDetail: temple.addressDetail ?? "",
    contactNumber: temple.contactNumber,
    introduction: temple.introduction ?? "",
    facilities: temple.facilities ?? "",
    maxConcurrentCapacity:
      temple.maxConcurrentCapacity === null ? "" : String(temple.maxConcurrentCapacity),
  };
}

/** 수정 화면 검사: 등록 검사 + 이미 있는 동시 수용 인원은 비울 수 없음 (백엔드 PATCH는 빈 값이면 그대로 둠) */
export function validateTempleEdit(
  values: TempleFormValues,
  current: TempleFormValues,
): TempleFormErrors {
  const errors = validateTempleForm(values);
  if (current.maxConcurrentCapacity && !values.maxConcurrentCapacity.trim()) {
    errors.maxConcurrentCapacity = "동시 수용 인원은 지울 수 없어요. 숫자를 바꿔 주세요.";
  }
  return errors;
}

/** 서버 값(current)과 비교해 바뀐 칸만 담습니다. 아무것도 안 바뀌면 빈 객체 */
export function toUpdateTempleBody(values: TempleFormValues, current: TempleFormValues) {
  const body: Record<string, string | number> = {};
  const changed = (name: keyof TempleFormValues) => values[name].trim() !== current[name].trim();

  for (const name of [
    "name",
    "region",
    "postalCode",
    "address",
    "contactNumber",
    // 선택 칸을 비우면 "" 를 보내 내용을 지웁니다
    "addressDetail",
    "introduction",
    "facilities",
  ] as const) {
    if (changed(name)) body[name] = values[name].trim();
  }

  const capacity = values.maxConcurrentCapacity.trim();
  if (changed("maxConcurrentCapacity") && capacity) {
    body.maxConcurrentCapacity = Number(capacity);
  }

  return body;
}
