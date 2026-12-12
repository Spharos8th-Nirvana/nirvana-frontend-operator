import type { NotificationItem } from "@/features/operator/notification/notification-types";

const timeFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : timeFormatter.format(date);
}

/** 알림 한 줄: 안 읽음 점, 제목, 받은 때, 내용. 누르면 onOpen */
export function OperatorNotificationRow({
  notification,
  onOpen,
  disabled,
  busy,
}: Readonly<{
  notification: NotificationItem;
  onOpen: (notificationUuid: string) => void;
  disabled: boolean;
  busy: boolean;
}>) {
  return (
    <button
      type="button"
      onClick={() => onOpen(notification.notificationUuid)}
      disabled={disabled}
      aria-busy={busy}
      className="flex w-full cursor-pointer items-start gap-3 px-5 py-4 text-left hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:outline-none disabled:cursor-wait"
    >
      <span
        aria-hidden="true"
        className={`mt-2 size-2 shrink-0 rounded-full ${notification.read ? "bg-transparent" : "bg-emerald-700"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span
            className={`text-sm wrap-anywhere ${notification.read ? "font-medium text-zinc-600" : "font-bold text-zinc-900"}`}
          >
            {!notification.read && <span className="sr-only">읽지 않음 </span>}
            {notification.title}
          </span>
          <time dateTime={notification.createdAt} className="shrink-0 text-xs text-zinc-500">
            {formatTime(notification.createdAt)}
          </time>
        </span>
        <span className="mt-1 block text-sm leading-6 break-keep wrap-anywhere text-zinc-600">
          {notification.content}
        </span>
      </span>
    </button>
  );
}
