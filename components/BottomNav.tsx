"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  {
    href: "/feed",
    label: "Today",
    icon: <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />,
  },
  {
    href: "/me",
    label: "My apps",
    icon: (
      <>
        <rect x="5" y="2" width="14" height="20" rx="3" />
        <path d="M11 18h2" />
      </>
    ),
  },
  {
    href: "/members",
    label: "Members",
    icon: (
      <>
        <circle cx="9" cy="8" r="4" />
        <path d="M1 21v-1a6 6 0 0112 0v1M17 11a3 3 0 100-6M23 21v-1a5 5 0 00-4-4.9" />
      </>
    ),
  },
];

/** Bottom tab bar: thumb-friendly on phones. */
export function BottomNav() {
  const path = usePathname();

  return (
    <nav className="tabbar">
      {tabs.map((t) => {
        const active = path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={active ? "active" : ""}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {t.icon}
            </svg>
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
