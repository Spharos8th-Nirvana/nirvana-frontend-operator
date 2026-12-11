export const PROGRAM_LIMITS = {
  name: 150,
  summary: 200,
  text: 10000,
  dietType: 50,
  intensity: 20,
  contactEmail: 254,
  keyword: 50,
} as const;

export const programCategories = [
  { value: "TEMPLE_STAY", label: "템플스테이" },
  { value: "TEMPLE_FOOD", label: "사찰 음식" },
  { value: "MINDFULNESS", label: "마음챙김" },
  { value: "SEON_MUDO", label: "선무도" },
  { value: "OTHER", label: "그 밖의 수행" },
] as const;

export type ProgramCategory = (typeof programCategories)[number]["value"];

export type ProgramFormValues = {
  name: string;
  category: string;
  adultPrice: string;
  youthPrice: string;
  rules: string;
  description: string;
  nights: string;
  dietType: string;
  languageSupport: string;
  intensity: string;
  startDate: string;
  endDate: string;
  summary: string;
  preparation: string;
  contactEmail: string;
};

export type ProgramFormErrors = Partial<Record<keyof ProgramFormValues, string>>;

export const programFieldNames: (keyof ProgramFormValues)[] = [
  "name",
  "category",
  "adultPrice",
  "youthPrice",
  "rules",
  "description",
  "nights",
  "dietType",
  "languageSupport",
  "intensity",
  "startDate",
  "endDate",
  "summary",
  "preparation",
  "contactEmail",
];

const tooLong = (value: string, max: number) => [...value].length > max;
const lengthError = (max: number) => `최대 ${max.toLocaleString("ko-KR")}자까지 입력할 수 있어요.`;

export function validateProgramForm(values: ProgramFormValues): ProgramFormErrors {
  const errors: ProgramFormErrors = {};

  if (!values.name.trim()) errors.name = "프로그램 이름을 입력해 주세요.";
  else if (tooLong(values.name.trim(), PROGRAM_LIMITS.name)) {
    errors.name = lengthError(PROGRAM_LIMITS.name);
  }

  if (!programCategories.some(({ value }) => value === values.category)) {
    errors.category = "프로그램 유형을 선택해 주세요.";
  }

  for (const name of ["adultPrice", "youthPrice"] as const) {
    if (!/^\d+$/.test(values[name].trim())) {
      errors[name] = "0 이상의 금액을 숫자로 입력해 주세요.";
    }
  }

  if (!values.rules.trim()) errors.rules = "참가 규칙을 입력해 주세요.";
  else if (tooLong(values.rules.trim(), PROGRAM_LIMITS.text)) {
    errors.rules = lengthError(PROGRAM_LIMITS.text);
  }

  for (const name of ["description", "preparation"] as const) {
    if (tooLong(values[name].trim(), PROGRAM_LIMITS.text)) {
      errors[name] = lengthError(PROGRAM_LIMITS.text);
    }
  }

  if (values.summary.trim() && tooLong(values.summary.trim(), PROGRAM_LIMITS.summary)) {
    errors.summary = lengthError(PROGRAM_LIMITS.summary);
  }
  if (values.dietType.trim() && tooLong(values.dietType.trim(), PROGRAM_LIMITS.dietType)) {
    errors.dietType = lengthError(PROGRAM_LIMITS.dietType);
  }
  if (values.intensity.trim() && tooLong(values.intensity.trim(), PROGRAM_LIMITS.intensity)) {
    errors.intensity = lengthError(PROGRAM_LIMITS.intensity);
  }
  if (
    values.contactEmail.trim() &&
    (tooLong(values.contactEmail.trim(), PROGRAM_LIMITS.contactEmail) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail.trim()))
  ) {
    errors.contactEmail = "올바른 이메일 주소를 입력해 주세요.";
  }
  if (values.nights.trim() && !/^\d+$/.test(values.nights.trim())) {
    errors.nights = "0 이상의 숫자를 입력해 주세요.";
  }
  if (values.startDate && values.endDate && values.startDate > values.endDate) {
    errors.endDate = "종료일은 시작일보다 빠를 수 없어요.";
  }

  return errors;
}

export function toCreateProgramBody(values: ProgramFormValues, templeUuid: string) {
  const optional = (value: string) => value.trim() || undefined;

  const body = {
    templeUuid,
    name: values.name.trim(),
    category: values.category as ProgramCategory,
    adultPrice: Number(values.adultPrice),
    youthPrice: Number(values.youthPrice),
    rules: values.rules.trim(),
    description: optional(values.description),
    nights: values.nights.trim() ? Number(values.nights) : undefined,
    dietType: optional(values.dietType),
    languageSupport:
      values.languageSupport === "true"
        ? true
        : values.languageSupport === "false"
          ? false
          : undefined,
    intensity: optional(values.intensity),
    startDate: optional(values.startDate),
    endDate: optional(values.endDate),
    summary: optional(values.summary),
    preparation: optional(values.preparation),
    contactEmail: optional(values.contactEmail),
  };

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

/** 수정 화면 검사: 등록 검사 + 서버가 비울 수 없는 칸(숙박 일수 · 시작일) */
export function validateProgramEdit(
  values: ProgramFormValues,
  current: ProgramFormValues,
): ProgramFormErrors {
  const errors = validateProgramForm(values);

  if (!values.nights.trim()) {
    errors.nights = "숙박 일수를 입력해 주세요. 당일 프로그램이면 0이에요.";
  }
  if (current.startDate && !values.startDate) {
    errors.startDate = "시작일은 지울 수 없어요. 날짜를 바꿔 주세요.";
  }

  return errors;
}

/** 서버 값(current)과 비교해 바뀐 칸만 담습니다. 아무것도 안 바뀌면 빈 객체 */
export function toUpdateProgramBody(values: ProgramFormValues, current: ProgramFormValues) {
  const body: Record<string, string | number | boolean> = {};
  const changed = (name: keyof ProgramFormValues) => values[name].trim() !== current[name].trim();

  if (changed("name")) body.name = values.name.trim();
  if (changed("category")) body.category = values.category;
  if (changed("rules")) body.rules = values.rules.trim();

  for (const name of ["adultPrice", "youthPrice", "nights"] as const) {
    if (changed(name)) body[name] = Number(values[name]);
  }

  // 빈 칸으로 바꾸면 "" 를 보내 내용을 지웁니다
  for (const name of [
    "description",
    "summary",
    "preparation",
    "dietType",
    "intensity",
    "contactEmail",
  ] as const) {
    if (changed(name)) body[name] = values[name].trim();
  }

  // 외국어 지원은 "선택 안 함"으로 되돌릴 수 없어서, 값을 고른 경우만 보냅니다
  if (changed("languageSupport") && values.languageSupport) {
    body.languageSupport = values.languageSupport === "true";
  }

  if (changed("startDate") && values.startDate) body.startDate = values.startDate;

  // 종료일을 지우면 상시 프로그램(종료일 없음)으로 되돌립니다
  if (changed("endDate")) {
    if (values.endDate) body.endDate = values.endDate;
    else body.clearEndDate = true;
  }

  return body;
}
