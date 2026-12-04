"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Pages that live under the Admin tab. They keep their own URLs; the tab just groups them. */
export const ADMIN_PAGES: Array<{ href: string; label: string; adminOnly?: boolean }> = [
  { href: "/admin", label: "Summary" },
  { href: "/ledger", label: "Ledger" },
  { href: "/reference/accounts", label: "Accounts" },
  { href: "/reference/classes", label: "Classes" },
  { href: "/settings/sync", label: "Sync", adminOnly: true },
  { href: "/settings/quickbooks", label: "QuickBooks", adminOnly: true },
  { href: "/settings/ai", label: "AI", adminOnly: true },
];

const MAIN = [
  { href: "/", label: "Overview" },
  { href: "/queue", label: "Queue" },
  { href: "/payroll", label: "Payroll" },
  { href: "/grants", label: "Grants" },
  { href: "/budget", label: "Budget remaining" },
  { href: "/funders", label: "Funders" },
  { href: "/admin", label: "Admin" },
];

const inAdmin = (p: string) => ["/admin", "/ledger", "/reference", "/settings"].some((x) => p === x || p.startsWith(x + "/"));

function isActive(href: string, path: string) {
  if (href === "/") return path === "/";
  if (href === "/admin") return inAdmin(path);
  return path === href || path.startsWith(href + "/");
}

export function MainNav() {
  const path = usePathname() ?? "/";
  return (
    <nav className="flex items-center gap-4 text-sm overflow-x-auto">
      {MAIN.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          className={isActive(n.href, path) ? "text-navy font-medium border-b-2 border-navy pb-0.5" : "text-muted hover:text-ink"}
        >
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

export function AdminSubnav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname() ?? "/";
  if (!inAdmin(path)) return null;
  return (
    <div className="border-b border-line bg-paper">
      <nav className="mx-auto max-w-6xl px-4 h-10 flex items-center gap-4 text-sm overflow-x-auto">
        <span className="text-xs uppercase tracking-[0.14em] text-accent font-mono">Admin</span>
        {ADMIN_PAGES.filter((p) => !p.adminOnly || isAdmin).map((p) => {
          const active = p.href === "/admin" ? path === "/admin" : path === p.href || path.startsWith(p.href + "/");
          return (
            <Link key={p.href} href={p.href} className={active ? "text-navy font-medium" : "text-muted hover:text-ink"}>
              {p.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
