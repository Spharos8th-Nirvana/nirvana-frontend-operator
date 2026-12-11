/**
 * 운영자 예약 목록 검색 조건 (주소의 ?… 값 → 검사한 조건)
 * booking-payment: programTitle 150자 · bookingNumber 30자 · contactName 50자, 날짜는 체험 시작일(한국 날짜), 상태 하나
 */
export const bookingStatuses = [
  { value: "PENDING_PAYMENT", label: "결제 대기" },
  { value: "CONFIRMED", label: "예약 확정" },
  { value: "COMPLETED", label: "이용 완료" },
  { value: "CANCELED", label: "취소" },
  { value: "NOSHOW", label: "노쇼" },
] as const;

export type BookingStatus = (typeof bookingStatuses)[number]["value"];

/** 상태를 바꾼 주체. 취소 내역에서 누가 취소했는지 보여 줄 때 씁니다 */
export const cancelByLabels: Record<string, string> = {
  USER: "예약자",
  OPERATOR: "사찰",
  ADMIN: "관리자",
  SYSTEM: "자동",
};

export type BookingSearch = {
  programTitle: string;
  bookingNumber: string;
  contactName: string;
  startDateFrom: string;
  startDateTo: string;
  status: BookingStatus | "";
  page: number;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isBookingStatus = (value: string): value is BookingStatus =>
  bookingStatuses.some((status) => status.value === value);

const text = (value: string | undefined, max: number) => (value ?? "").trim().slice(0, max);

const date = (value: string | undefined) =>
  value && DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(value)) ? value : "";

/** 주소 값을 검사해 조건으로 바꿉니다. 형식이 틀린 값은 빈 값(조건 없음)으로 둡니다 */
export function toBookingSearch(params: Record<string, string | undefined>): BookingSearch {
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Number(params.page) : 0;
  return {
    programTitle: text(params.programTitle, 150),
    bookingNumber: text(params.bookingNumber, 30),
    contactName: text(params.contactName, 50),
    startDateFrom: date(params.startDateFrom),
    startDateTo: date(params.startDateTo),
    status: isBookingStatus(params.status ?? "") ? (params.status as BookingStatus) : "",
    page,
  };
}

/** 빈 조건은 빼고 주소 값으로 만듭니다 (page 는 따로 넣습니다) */
export function toSearchQuery(search: BookingSearch) {
  const query = new URLSearchParams();
  for (const key of [
    "programTitle",
    "bookingNumber",
    "contactName",
    "startDateFrom",
    "startDateTo",
    "status",
  ] as const) {
    if (search[key]) query.set(key, search[key]);
  }
  return query;
}
