import Link from "next/link";

const links = [
  { href: "/", label: "대시보드" },
  { href: "/temple", label: "사찰 설정" },
  { href: "/stamp", label: "스탬프 도안" },
  { href: "/notices", label: "공지사항" },
  { href: "/programs", label: "프로그램" },
  { href: "/bookings", label: "예약" },
  { href: "/profile", label: "내 프로필" },
];

export function OperatorNavigation() {
  return (
    <nav aria-label="운영자 메뉴">
      <ul className="space-y-1">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              className="block rounded-md px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
