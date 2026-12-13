/**
 * 직원·권한 화면의 이름표와 입력 검사. 화면(폼)과 서버 액션이 함께 씁니다.
 * 최종 검증은 백엔드(Member·Auth)가 합니다.
 */
import {
  validateNewPassword,
  validateOperatorName,
} from "@/features/operator/profile/validate-profile";

export const staffRoleLabels = {
  OWNER: "대표",
  MANAGER: "매니저",
  STAFF: "직원",
  TRAINEE: "수습",
} as const;

export const staffRoleDescriptions = {
  MANAGER: "권한 표에서 정한 일을 할 수 있어요.",
  STAFF: "권한 표에서 정한 일을 할 수 있어요.",
  TRAINEE: "보기만 할 수 있어요. 새로 추가한 직원은 수습으로 시작해요.",
} as const;

/** 권한 표 묶음과 이름 (백엔드 권한 이름 19개) */
export const permissionGroups: { label: string; items: { code: string; label: string }[] }[] = [
  { label: "사찰", items: [{ code: "templeRead", label: "사찰 정보 보기" }] },
  {
    label: "프로그램",
    items: [
      { code: "programRead", label: "프로그램 보기" },
      { code: "programCreate", label: "프로그램 만들기" },
      { code: "programUpdate", label: "프로그램 고치기" },
      { code: "programStatusUpdate", label: "프로그램 판매 상태 바꾸기" },
    ],
  },
  {
    label: "일정",
    items: [
      { code: "scheduleRead", label: "일정 보기" },
      { code: "scheduleCreate", label: "일정 만들기" },
      { code: "scheduleUpdate", label: "일정 고치기" },
      { code: "scheduleStatusUpdate", label: "일정 상태 바꾸기" },
    ],
  },
  {
    label: "예약·결제",
    items: [
      { code: "bookingRead", label: "예약 보기" },
      { code: "bookingCancel", label: "예약 취소" },
      { code: "bookingAttendance", label: "체험 완료·노쇼 처리" },
      { code: "paymentRead", label: "결제 보기" },
      { code: "refundRead", label: "환불 보기" },
    ],
  },
  {
    label: "후기",
    items: [
      { code: "reviewRead", label: "후기 보기" },
      { code: "reviewManage", label: "후기 관리" },
    ],
  },
  {
    label: "스탬프",
    items: [
      { code: "stampRead", label: "스탬프 도안 보기" },
      { code: "stampUpdate", label: "스탬프 도안 고치기" },
    ],
  },
  { label: "공지", items: [{ code: "noticeManage", label: "공지 관리" }] },
];

export const permissionCodes = permissionGroups.flatMap((group) =>
  group.items.map((item) => item.code),
);

const EMAIL_MAX_LENGTH = 255;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type StaffFormValues = { email: string; password: string; name: string };
export type StaffFormErrors = Partial<Record<keyof StaffFormValues, string>>;

export function validateStaffForm(values: StaffFormValues): StaffFormErrors {
  const errors: StaffFormErrors = {};

  const email = values.email.trim();
  if (!email) errors.email = "이메일을 입력해 주세요.";
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.email = "이메일 형식을 확인해 주세요.";
  }

  if (!values.password) errors.password = "초기 비밀번호를 입력해 주세요.";
  else {
    const passwordError = validateNewPassword(values.password);
    if (passwordError) errors.password = passwordError;
  }

  const nameError = validateOperatorName(values.name);
  if (nameError) errors.name = nameError;

  return errors;
}
