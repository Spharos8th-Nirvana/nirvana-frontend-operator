/**
 * 사찰 공지 입력 규칙과 본문 변환
 * - 화면은 여러 줄 글 상자로 받고, 저장할 때 줄마다 <p> 문단으로 바꿉니다 (빈 줄은 빈 문단)
 * - 백엔드는 저장할 때 허용한 태그만 남기므로(p, br 등) 여기서는 글자만 안전하게 바꿉니다
 */

export const NOTICE_LIMITS = { title: 200, content: 10_000 } as const;

export type NoticeFormValues = { title: string; content: string };
export type NoticeFormErrors = Partial<Record<keyof NoticeFormValues, string>>;

const count = (value: string) => [...value].length;

export function validateNoticeForm(values: NoticeFormValues): NoticeFormErrors {
  const errors: NoticeFormErrors = {};
  const title = values.title.trim();
  const content = values.content.trim();

  if (!title) errors.title = "제목을 입력해 주세요.";
  else if (count(title) > NOTICE_LIMITS.title) {
    errors.title = `제목은 ${NOTICE_LIMITS.title}자까지 쓸 수 있어요.`;
  }

  if (!content) errors.content = "내용을 입력해 주세요.";
  else if (count(content) > NOTICE_LIMITS.content) {
    errors.content = `내용은 ${NOTICE_LIMITS.content.toLocaleString("ko-KR")}자까지 쓸 수 있어요.`;
  }

  return errors;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function unescapeHtml(value: string) {
  return value
    .replaceAll("&nbsp;", " ")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");
}

/** 글 상자 내용 → 저장할 HTML. 줄마다 문단 하나, 빈 줄은 <p><br></p> */
export function noticeTextToHtml(content: string) {
  return content
    .trim()
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : "<p><br></p>"))
    .join("");
}

/** 저장된 HTML → 글 상자 내용. 문단·줄바꿈은 줄로, 나머지 태그는 지웁니다 */
export function noticeHtmlToText(html: string) {
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return unescapeHtml(text)
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
