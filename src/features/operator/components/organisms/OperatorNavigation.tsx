"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** 운영자 메뉴. 아이콘은 SVG로 직접 그리고, 화면 읽기 프로그램은 메뉴 이름만 읽습니다 */
const links: { href: string; label: string; icon: ReactNode; ownerOnly?: boolean }[] = [
  {
    href: "/",
    label: "대시보드",
    icon: (
      <>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </>
    ),
  },
  {
    href: "/temple",
    label: "사찰 설정",
    icon: <path d="M3 9c3 0 6-2 9-5 3 3 6 5 9 5M5 9v11h14V9M10 20v-5h4v5" />,
  },
  {
    href: "/stamp",
    label: "스탬프 도안",
    icon: (
      <>
        <circle cx="12" cy="9" r="5" />
        <path d="M9.5 13.5 8 21l4-2 4 2-1.5-7.5" />
      </>
    ),
  },
  {
    href: "/notices",
    label: "공지사항",
    icon: (
      <path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1ZM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11" />
    ),
  },
  {
    href: "/programs",
    label: "프로그램",
    icon: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M7 9h10M7 13h10M7 17h6" />
      </>
    ),
  },
  {
    href: "/bookings",
    label: "예약",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18M9 15l2 2 4-4" />
      </>
    ),
  },
  {
    href: "/staff",
    label: "직원·권한",
    ownerOnly: true,
    icon: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" />
      </>
    ),
  },
  {
    href: "/profile",
    label: "내 프로필",
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
  },
];

/** 지금 주소가 이 메뉴이거나 그 하위 화면인지. 대시보드(/)는 정확히 같을 때만 */
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function OperatorNavigation({ showStaffMenu = false }: { showStaffMenu?: boolean }) {
  const pathname = usePathname();
  const visibleLinks = links.filter((link) => !link.ownerOnly || showStaffMenu);

  return (
    <nav aria-label="운영자 메뉴">
      <ul className="space-y-1">
        {visibleLinks.map(({ href, label, icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3.5 rounded-md px-3 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${
                  active
                    ? "bg-emerald-800 text-white"
                    : "text-zinc-800 hover:bg-emerald-50 hover:text-emerald-900"
                }`}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`shrink-0 ${active ? "" : "text-emerald-800"}`}
                >
                  {icon}
                </svg>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
