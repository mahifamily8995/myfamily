"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  Home,
  LayoutGrid,
  LogOut,
  Settings,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/misc";
import { MODULE_UI } from "@/lib/modules";
import { cn, ROLE_LABELS } from "@/lib/utils";
import type { AppRole, ModuleKey } from "@/types/db";

export interface ShellProps {
  user: { name: string; role: AppRole };
  modules: { key: ModuleKey; name: string }[];
  isAdmin: boolean;
  unread: number;
  children: React.ReactNode;
}

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };

function useNav(modules: ShellProps["modules"], isAdmin: boolean) {
  const main: NavItem[] = [
    { href: "/", label: "Dashboard", icon: Home },
    ...modules.map((m) => ({ href: MODULE_UI[m.key].route, label: m.name, icon: MODULE_UI[m.key].icon })),
  ];
  const admin: NavItem[] = isAdmin
    ? [
        { href: "/admin/users", label: "Family Accounts", icon: Users },
        { href: "/admin/access", label: "Module Access", icon: ShieldCheck },
        { href: "/admin/settings", label: "Settings", icon: Settings },
      ]
    : [];
  const account: NavItem[] = [
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/profile", label: "My Profile", icon: User },
  ];
  return { main, admin, account };
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
                active
                  ? "bg-gold-gradient font-semibold text-brand-900 shadow"
                  : "text-brand-100 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SignOutButton({ className }: { className?: string }) {
  return (
    <form action="/auth/signout" method="post" className={className}>
      <button
        type="submit"
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-brand-100 hover:bg-white/10 hover:text-white"
      >
        <LogOut className="h-[18px] w-[18px]" /> Log out
      </button>
    </form>
  );
}

function SidebarContent({
  nav,
  pathname,
  user,
  onNavigate,
}: {
  nav: ReturnType<typeof useNav>;
  pathname: string;
  user: ShellProps["user"];
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <NavList items={nav.main} pathname={pathname} onNavigate={onNavigate} />
        {nav.admin.length > 0 && (
          <div>
            <p className="mb-1.5 px-3 text-[0.68rem] font-semibold tracking-widest text-gold-400/80 uppercase">
              Admin
            </p>
            <NavList items={nav.admin} pathname={pathname} onNavigate={onNavigate} />
          </div>
        )}
        <div>
          <p className="mb-1.5 px-3 text-[0.68rem] font-semibold tracking-widest text-gold-400/80 uppercase">
            Account
          </p>
          <NavList items={nav.account} pathname={pathname} onNavigate={onNavigate} />
        </div>
      </div>
      <div className="border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-3 px-3">
          <Avatar name={user.name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="text-xs text-gold-300/80">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>
        <SignOutButton />
      </div>
    </div>
  );
}

export function AppShell({ user, modules, isAdmin, unread, children }: ShellProps) {
  const pathname = usePathname();
  const nav = useNav(modules, isAdmin);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const bottom = [
    { href: "/", label: "Home", icon: Home },
    ...modules.slice(0, 3).map((m) => ({
      href: MODULE_UI[m.key].route,
      label: MODULE_UI[m.key].short,
      icon: MODULE_UI[m.key].icon,
    })),
  ];

  return (
    <div className="min-h-dvh bg-brand-50/40">
      {/* Desktop sidebar */}
      <aside className="bg-brand-gradient fixed inset-y-0 left-0 z-30 hidden w-64 flex-col lg:flex">
        <Link href="/" className="flex h-16 items-center border-b border-white/10 px-5">
          <Logo showTagline />
        </Link>
        <SidebarContent nav={nav} pathname={pathname} user={user} />
      </aside>

      {/* Mobile top bar */}
      <header className="bg-brand-gradient sticky top-0 z-30 flex h-14 items-center justify-between px-4 lg:hidden">
        <Link href="/" aria-label="Home">
          <Logo size="sm" />
        </Link>
        <Link
          href="/notifications"
          className="relative rounded-full p-2 text-gold-300 hover:bg-white/10"
          aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
      </header>

      {/* Desktop top bar */}
      <div className="sticky top-0 z-20 hidden h-16 items-center justify-end gap-2 border-b border-brand-100 bg-white/90 px-8 backdrop-blur lg:ml-64 lg:flex">
        <Link
          href="/notifications"
          className="relative rounded-full p-2 text-brand-700 hover:bg-brand-50"
          aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
        <Link href="/profile" className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 hover:bg-brand-50">
          <Avatar name={user.name} />
          <span className="text-sm font-medium text-brand-900">{user.name}</span>
        </Link>
      </div>

      <main className="px-4 pt-4 pb-24 sm:px-6 lg:ml-64 lg:px-8 lg:pt-6 lg:pb-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-100 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid grid-cols-5">
          {bottom.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center gap-0.5 py-2 text-[11px]",
                    active ? "font-semibold text-brand-800" : "text-slate-500",
                  )}
                >
                  <Icon className={cn("h-5 w-5", active && "text-gold-600")} />
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li className={cn(bottom.length < 4 && "col-start-5")}>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex w-full flex-col items-center gap-0.5 py-2 text-[11px] text-slate-500"
            >
              <LayoutGrid className="h-5 w-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* Mobile full menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-brand-950/60" onClick={() => setMenuOpen(false)} />
          <div className="bg-brand-gradient absolute inset-y-0 right-0 flex w-[85%] max-w-xs flex-col shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-2 text-gold-300 hover:bg-white/10"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent nav={nav} pathname={pathname} user={user} onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
