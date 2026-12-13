/**
 * 사찰 공지 입력 규칙
 * - 내용은 에디터가 만든 HTML입니다. 허용 태그만 남기는 최종 정제는 백엔드가 합니다
 * - 글자 수는 태그를 뺀 글자로 셉니다
 */

export const NOTICE_LIMITS = { title: 200, content: 10_000 } as const;

export type NoticeFormValues = { title: string; content: string };
export type NoticeFormErrors = Partial<Record<keyof NoticeFormValues, string>>;

const count = (value: string) => [...value].length;

/** HTML에서 태그를 뺀 글자 */
export function noticePlainText(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateNoticeForm(values: NoticeFormValues): NoticeFormErrors {
  const errors: NoticeFormErrors = {};
  const title = values.title.trim();
  const text = noticePlainText(values.content);
  const hasImage = /<img\s/i.test(values.content);

  if (!title) errors.title = "제목을 입력해 주세요.";
  else if (count(title) > NOTICE_LIMITS.title) {
    errors.title = `제목은 ${NOTICE_LIMITS.title}자까지 쓸 수 있어요.`;
  }

  if (!text && !hasImage) errors.content = "내용을 입력해 주세요.";
  else if (count(text) > NOTICE_LIMITS.content) {
    errors.content = `내용은 ${NOTICE_LIMITS.content.toLocaleString("ko-KR")}자까지 쓸 수 있어요.`;
  }

  return errors;
}
