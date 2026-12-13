/**
 * 내 프로필 입력 검사. 화면(폼)과 서버 액션이 함께 씁니다.
 * 규칙은 Auth(이름 AUTH-96, 비밀번호 AUTH-15)와 같게 맞추고, 최종 검증은 Auth가 합니다.
 */

const NAME_MAX_LENGTH = 100;
// 문자·결합 부호와 지정 기호(- ' ’ .)만, 단어 사이 공백 한 칸 허용 (Auth NamePolicy 공통 규칙)
const NAME_PATTERN = /^[\p{L}\p{M}'’.-]+(?: [\p{L}\p{M}'’.-]+)*$/u;

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 64;
const PASSWORD_MAX_BYTES = 72;

export const passwordRuleText = "8~64자, 영문 대문자·소문자·숫자·특수문자(!@#$%^&*) 중 3종류 이상";

export type PasswordChangeValues = {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirmation: string;
};

export type PasswordChangeErrors = Partial<Record<keyof PasswordChangeValues, string>>;

export function validateOperatorName(value: string): string | undefined {
  const name = value.trim();
  if (!name) return "이름을 입력해 주세요.";
  if ([...name].length > NAME_MAX_LENGTH)
    return `이름은 ${NAME_MAX_LENGTH}자까지 입력할 수 있어요.`;
  if (!NAME_PATTERN.test(name) || !/\p{L}/u.test(name)) {
    return "이름에는 숫자와 이모지를 쓸 수 없어요.";
  }
  return undefined;
}

function countPasswordKinds(value: string) {
  return [/[A-Z]/, /[a-z]/, /[0-9]/, /[!@#$%^&*]/].filter((rule) => rule.test(value)).length;
}

/** 비밀번호 규칙 검사 (Auth AUTH-15). 직원 초기 비밀번호 검사에도 씁니다 */
export function validateNewPassword(value: string): string | undefined {
  if (!value) return "새 비밀번호를 입력해 주세요.";
  const length = [...value].length;
  if (length > PASSWORD_MAX_LENGTH || new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) {
    return `비밀번호는 ${PASSWORD_MAX_LENGTH}자까지 입력할 수 있어요.`;
  }
  if (length < PASSWORD_MIN_LENGTH || countPasswordKinds(value) < 3) {
    return "비밀번호 규칙을 확인해 주세요.";
  }
  return undefined;
}

export function validatePasswordChange(values: PasswordChangeValues): PasswordChangeErrors {
  const errors: PasswordChangeErrors = {};

  if (!values.currentPassword) errors.currentPassword = "지금 비밀번호를 입력해 주세요.";

  const newPasswordError = validateNewPassword(values.newPassword);
  if (newPasswordError) {
    errors.newPassword = newPasswordError;
  } else if (values.newPassword === values.currentPassword) {
    errors.newPassword = "지금 비밀번호와 다른 비밀번호를 입력해 주세요.";
  }

  if (!values.newPasswordConfirmation) {
    errors.newPasswordConfirmation = "새 비밀번호를 한 번 더 입력해 주세요.";
  } else if (values.newPasswordConfirmation !== values.newPassword) {
    errors.newPasswordConfirmation = "새 비밀번호가 일치하지 않아요.";
  }

  return errors;
}
