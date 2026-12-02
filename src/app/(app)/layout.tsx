"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { canAccess } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { BottomNav } from "@/components/layout/BottomNav";
import { PageLoader } from "@/components/ui/Skeleton";

const SIDEBAR_KEY = "siruang:sidebar:open";

/** Proteksi halaman: wajib login, dan menu dibatasi sesuai role (RBAC). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(true);

  const allowed = !!user && canAccess(user.role, pathname);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_KEY);
      if (saved === "false") setDesktopOpen(false);
    } catch {
      /* abaikan */
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (!allowed) router.replace("/dashboard");
  }, [ready, user, allowed, router]);

  const toggleDesktop = useCallback(() => {
    setDesktopOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_KEY, String(next));
      } catch {
        /* abaikan */
      }
      return next;
    });
  }, []);

  if (!ready || !user || !allowed) return <PageLoader />;

  return (
    <div className="min-h-screen">
      <Sidebar desktopOpen={desktopOpen} onToggleDesktop={toggleDesktop} />
      <div className={cn("transition-[padding] duration-200", desktopOpen ? "lg:pl-64" : "lg:pl-16")}>
        <Topbar />
        <main
          className={cn(
            "mx-auto w-full px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8",
            desktopOpen ? "max-w-7xl" : "max-w-screen-2xl"
          )}
        >
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
