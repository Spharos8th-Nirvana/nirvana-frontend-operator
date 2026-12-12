/** 알림을 눌렀을 때 열 대상 종류. targetUuid와 함께 옵니다 */
export type NotificationTargetType = "BOOKING" | "REFUND" | "TEMPLE" | "PROGRAM" | "POST";

/** 알림 한 건 (제목·내용은 백엔드가 완성해서 줍니다) */
export type NotificationItem = {
  notificationUuid: string;
  /** 알림 종류 (예: TEMPLE_STATUS_CHANGED, PROGRAM_ADMIN_SUSPENDED) */
  typeCode: string;
  title: string;
  content: string;
  targetType: NotificationTargetType | null;
  targetUuid: string | null;
  read: boolean;
  createdAt: string;
};

export type NotificationPage = {
  content: NotificationItem[];
  totalPages: number;
};

/**
 * 알림을 열었을 때 결과
 * - href 있음: 그 화면으로 이동
 * - href 없음: 읽음 처리만 하고 안내 문구 (운영자 화면에 없는 대상)
 */
export type OpenNotificationResult =
  | { ok: true; href: string }
  | { ok: true; href: null; message: string }
  | { ok: false; message: string };

/** 알림 숫자·목록을 다시 불러오라는 브라우저 이벤트 이름 (알림을 읽은 뒤에 보냄) */
export const NOTIFICATIONS_CHANGED_EVENT = "nirvana-operator:notifications-changed";
