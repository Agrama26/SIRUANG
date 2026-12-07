"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HeartPulse, LogOut, Menu, PanelLeftClose } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { NAV_ITEMS, navLabel } from "@/lib/rbac";
import { ROLE_LABEL } from "@/lib/constants";
import { cn, initials } from "@/lib/utils";
import { NavIcon } from "./nav-icons";

export function BrandLogo() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
        <HeartPulse className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-base font-semibold tracking-tight">SIRUANG</p>
        <p className="truncate text-xs text-ink-muted">Manajemen Pasien</p>
      </div>
    </div>
  );
}

export function NavLinks({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user) return null;
  const items = NAV_ITEMS.filter((i) => i.roles.includes(user.role));

  return (
    <nav aria-label="Navigasi utama" className="space-y-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const label = navLabel(item, user.role);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
            className={cn(
              "flex min-h-[44px] items-center rounded-lg text-sm transition-colors",
              collapsed ? "mx-auto w-11 justify-center px-0" : "gap-3 px-3",
              active
                ? "bg-brand-soft font-semibold text-brand-dark"
                : "text-slate-600 hover:bg-slate-100 hover:text-ink"
            )}
          >
            <NavIcon name={item.icon} className="h-5 w-5 shrink-0" />
            {!collapsed && label}
          </Link>
        );
      })}
    </nav>
  );
}

function LogoutButton({ onDone }: { onDone?: () => void }) {
  const { logout } = useAuth();
  const router = useRouter();

  return (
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
  );
}

export function UserCard({ onDone }: { onDone?: () => void }) {
  const { user } = useAuth();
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
      <LogoutButton onDone={onDone} />
    </div>
  );
}

interface SidebarProps {
  desktopOpen: boolean;
  onToggleDesktop: () => void;
}

/** Sidebar kiri untuk layar lebar (lg ke atas); bisa diperkecil menjadi rail hamburger di sisi kiri. */
export function Sidebar({ desktopOpen, onToggleDesktop }: SidebarProps) {
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex",
        desktopOpen ? "w-64 p-4" : "w-16 items-center px-2 py-4"
      )}
    >
      {desktopOpen ? (
        <>
          <div className="flex items-center justify-between gap-2 px-1 py-2">
            <BrandLogo />
            <button
              type="button"
              onClick={onToggleDesktop}
              className="icon-btn shrink-0"
              aria-label="Perkecil sidebar menjadi menu hamburger"
              title="Perkecil sidebar (tampilan lebih luas)"
            >
              <PanelLeftClose className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-6 flex-1 overflow-y-auto">
            <NavLinks />
          </div>
          <UserCard />
        </>
      ) : (
        <>
          <div className="py-2">
            <button
              type="button"
              onClick={onToggleDesktop}
              className="icon-btn"
              aria-label="Buka sidebar penuh"
              title="Buka sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-6 w-full flex-1 overflow-y-auto">
            <NavLinks collapsed />
          </div>
          <LogoutButton />
        </>
      )}
    </aside>
  );
}
