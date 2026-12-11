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
const lengthError = (max: number) =>
  `최대 ${max.toLocaleString("ko-KR")}자까지 입력할 수 있어요.`;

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

  return Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined),
  );
}