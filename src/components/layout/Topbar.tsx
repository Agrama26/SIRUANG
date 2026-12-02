"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartPulse } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { NAV_ITEMS } from "@/lib/rbac";
import { initials } from "@/lib/utils";

/** Header ringkas khusus mobile/tablet (di bawah lg). */
export function Topbar() {
  const { user } = useAuth();
  const pathname = usePathname();
  const current = [...NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => pathname.startsWith(i.href));

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur lg:hidden">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
          <HeartPulse className="h-4 w-4" aria-hidden />
        </span>
        <p className="truncate text-sm font-semibold">{current?.label ?? "SIRUANG"}</p>
      </div>
      {user && (
        <Link
          href="/pengaturan"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-dark"
          aria-label={user.nama}
          title={user.nama}
        >
          {initials(user.nama)}
        </Link>
      )}
    </header>
  );
}
