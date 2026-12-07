"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { NAV_ITEMS, navLabel } from "@/lib/rbac";
import type { Role } from "@/types";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icons";
import { BrandLogo, NavLinks, UserCard } from "./Sidebar";

const PRIMARY: Record<Role, string[]> = {
  perawat: ["/dashboard", "/pasien", "/laporan-harian", "/riwayat-pasien"],
  admin: ["/dashboard", "/pasien", "/laporan-harian", "/aktivitas"],
};

const SHORT_LABEL: Record<string, string> = {
  "/dashboard": "Beranda",
  "/pasien": "Pasien",
  "/laporan-harian": "Laporan",
  "/riwayat-pasien": "Riwayat",
  "/aktivitas": "Audit",
  "/rekapitulasi": "Rekap",
  "/pengaturan": "Akun",
};

/** Navigasi bawah untuk mobile; menu "Lainnya" membuka seluruh navigasi. */
export function BottomNav() {
  const { user } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  if (!user) return null;
  const items = PRIMARY[user.role]
    .map((href) => NAV_ITEMS.find((i) => i.href === href))
    .filter((i): i is (typeof NAV_ITEMS)[number] => Boolean(i));

  return (
    <>
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                    active ? "text-brand-dark" : "text-ink-muted"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                      active && "bg-brand-soft"
                    )}
                  >
                    <NavIcon name={item.icon} className="h-5 w-5" />
                  </span>
                  {SHORT_LABEL[item.href] ?? navLabel(item, user?.role)}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-muted"
            >
              <span className="flex h-7 w-12 items-center justify-center">
                <Menu className="h-5 w-5" aria-hidden />
              </span>
              Lainnya
            </button>
          </li>
        </ul>
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade-in bg-slate-900/40" onClick={() => setMenuOpen(false)} aria-hidden />
          <div className="absolute inset-x-0 bottom-0 max-h-[88vh] animate-slide-up overflow-y-auto rounded-t-2xl bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <BrandLogo />
              <button type="button" className="icon-btn" aria-label="Tutup menu" onClick={() => setMenuOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavLinks onNavigate={() => setMenuOpen(false)} />
            <div className="mt-4">
              <UserCard onDone={() => setMenuOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
