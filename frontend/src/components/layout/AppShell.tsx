"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { useSession } from "@/modules/auth/api/auth.api";
import { LogoutButton } from "@/modules/auth/components/LogoutButton";

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

// A nav entry from a paths.ts route.
export const navItem = (route: { label: string; getHref: () => string }, icon: ReactNode): NavItem => ({
  href: route.getHref(),
  label: route.label,
  icon,
});

// The signed-in app frame. Mobile: top bar + bottom tab bar. Desktop (md+): sidebar.
export function AppShell({ nav, children }: { nav: NavItem[]; children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useSession();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const home = nav[0]?.href;

  return (
    <div className="flex min-h-screen flex-1 bg-slate-50">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <Logo href={home} />
        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className="flex h-11 items-center gap-3 rounded-lg px-3 font-medium text-slate-600 hover:bg-slate-100 aria-[current=page]:bg-violet-50 aria-[current=page]:text-violet-700"
            >
              {item.icon}
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-slate-200 pt-4">
          <p className="truncate font-semibold text-slate-900">{user?.fullName ?? user?.email}</p>
          <p className="truncate text-sm text-slate-500">{user?.email}</p>
          <LogoutButton className="mt-3 w-full" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
          <Logo href={home} />
          <LogoutButton className="h-9 px-3 text-sm" />
        </header>

        {/* bottom padding on mobile so the tab bar never covers content */}
        <main className="flex flex-1 flex-col pb-20 md:pb-0">{children}</main>

        {nav.length > 0 && (
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
          >
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-slate-500 aria-[current=page]:text-violet-700"
              >
                {item.icon}
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
