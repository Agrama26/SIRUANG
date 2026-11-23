"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HeartPulse, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { NAV_ITEMS } from "@/lib/rbac";
import { ROLE_LABEL } from "@/lib/constants";
import { cn, initials } from "@/lib/utils";
import { NavIcon } from "./nav-icons";

export function BrandLogo() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
        <HeartPulse className="h-5 w-5" aria-hidden />
      </span>
      <div className="leading-tight">
        <p className="text-base font-semibold tracking-tight">SIRUANG</p>
        <p className="text-xs text-ink-muted">Manajemen Pasien Ruangan</p>
      </div>
    </div>
  );
}

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user) return null;
  const items = NAV_ITEMS.filter((i) => i.roles.includes(user.role));

  return (
    <nav aria-label="Navigasi utama" className="space-y-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm transition-colors",
              active
                ? "bg-brand-soft font-semibold text-brand-dark"
                : "text-slate-600 hover:bg-slate-100 hover:text-ink"
            )}
          >
            <NavIcon name={item.icon} className="h-5 w-5 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function UserCard({ onDone }: { onDone?: () => void }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  if (!user) return null;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-line p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-dark">
        {initials(user.nama)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.nama}</p>
        <p className="text-xs text-ink-muted">{ROLE_LABEL[user.role]}</p>
      </div>
      <button
        type="button"
        className="icon-btn shrink-0"
        aria-label="Keluar"
        title="Keluar"
        onClick={async () => {
          onDone?.();
          await logout();
          router.replace("/login");
        }}
      >
        <LogOut className="h-5 w-5" />
      </button>
    </div>
  );
}

/** Sidebar kiri untuk layar lebar (lg ke atas). */
export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface p-4 lg:flex">
      <div className="px-1 py-2">
        <BrandLogo />
      </div>
      <div className="mt-6 flex-1 overflow-y-auto">
        <NavLinks />
      </div>
      <UserCard />
    </aside>
  );
}
