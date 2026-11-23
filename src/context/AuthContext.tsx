"use client";

import { useData } from "./DataContext";

/**
 * Akses autentikasi. Sesi dikelola oleh DataProvider agar identitas pengguna
 * yang login otomatis tercatat pada audit trail setiap perubahan data.
 * (Saat Supabase dihubungkan, ganti implementasi login/logout di DataProvider
 * dengan supabase.auth.signInWithPassword / signOut.)
 */
export function useAuth() {
  const { ready, currentUser, login, logout } = useData();
  return { ready, user: currentUser, login, logout };
}
