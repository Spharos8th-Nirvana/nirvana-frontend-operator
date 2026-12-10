import Link from "next/link";

const links = [
  { href: "/", label: "대시보드" },
  { href: "/#operator-account", label: "내 계정 정보" },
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
