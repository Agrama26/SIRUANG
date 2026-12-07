import type { Role } from "@/types";

export interface NavItem {
  label: string;
  href: string;
  icon: string; // nama ikon Lucide
  roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard", roles: ["admin", "perawat"] },
  { label: "Data Pasien & Kelompok", href: "/pasien", icon: "Users", roles: ["admin", "perawat"] },
  { label: "Laporan Harian Shift", href: "/laporan-harian", icon: "ClipboardList", roles: ["admin", "perawat"] },
  { label: "Riwayat Pasien", href: "/riwayat-pasien", icon: "History", roles: ["admin", "perawat"] },
  { label: "Rekapitulasi & Indikator Mutu", href: "/rekapitulasi", icon: "BarChart3", roles: ["admin"] },
  { label: "Audit Trail", href: "/aktivitas", icon: "ShieldCheck", roles: ["admin"] },
  { label: "Manajemen Akun", href: "/pengaturan", icon: "Settings", roles: ["admin", "perawat"] },
];

/** Perawat hanya mengelola akunnya sendiri, jadi menunya disebut "Akun Saya". */
export const navLabel = (item: NavItem, role?: Role): string =>
  item.href === "/pengaturan" && role === "perawat" ? "Akun Saya" : item.label;

export function canAccess(role: Role, pathname: string): boolean {
  const item = NAV_ITEMS.find((n) => pathname.startsWith(n.href));
  return item ? item.roles.includes(role) : true;
}

// TODO: izin granular (can("patient:create"), can("user:manage"), dst.)
