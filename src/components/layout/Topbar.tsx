"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartPulse, Menu } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { NAV_ITEMS } from "@/lib/rbac";
import { cn, initials } from "@/lib/utils";

interface TopbarProps {
  /** Tampilkan juga di layar lebar saat sidebar diperkecil ke mode hamburger. */
  showOnDesktop?: boolean;
  onOpenMenu: () => void;
}

/** Header ringkas dengan tombol menu hamburger. */
export function Topbar({ showOnDesktop = false, onOpenMenu }: TopbarProps) {
  const { user } = useAuth();
  const pathname = usePathname();
  const current = [...NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => pathname.startsWith(i.href));

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6",
        !showOnDesktop && "lg:hidden"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenMenu}
          className="icon-btn -ml-2 shrink-0"
          aria-label="Buka menu navigasi"
          title="Buka menu sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
          <HeartPulse className="h-4 w-4" aria-hidden />
        </span>
        <p className="truncate text-sm font-semibold">{current?.label ?? "SIRUANG"}</p>
      </div>
      {user && (
        <Link
          href="/pengaturan"
          className="flex min-w-0 items-center gap-2 rounded-full py-1 pl-2 pr-1 transition-colors hover:bg-slate-100"
          title={user.nama}
        >
          <span className="hidden truncate text-sm font-medium text-ink sm:inline">{user.nama}</span>
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-dark"
            aria-label={user.nama}
          >
            {initials(user.nama)}
          </span>
        </Link>
      )}
    </header>
  );
}
