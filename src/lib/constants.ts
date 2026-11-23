import type { AuditAction, PatientStatus, Role, Shift } from "@/types";

export const SHIFTS: { value: Shift; label: string; jam: string }[] = [
  { value: "pagi", label: "Pagi", jam: "07.00 – 14.00" },
  { value: "siang", label: "Siang", jam: "14.00 – 21.00" },
  { value: "malam", label: "Malam", jam: "21.00 – 07.00" },
];

export const SHIFT_LABEL: Record<Shift, string> = {
  pagi: "Shift Pagi",
  siang: "Shift Siang",
  malam: "Shift Malam",
};

export const STATUS_LABEL: Record<PatientStatus, string> = {
  dirawat: "Dirawat",
  persiapan_keluar: "Persiapan Keluar",
  sudah_keluar: "Sudah Keluar",
};

export const AKSI_LABEL: Record<AuditAction, string> = {
  tambah: "Tambah",
  edit: "Edit",
  update: "Update",
  discharge: "Discharge",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Kepala Ruangan",
  perawat: "Perawat",
};

// Hanya untuk mode demo (tanpa backend). Produksi memakai Supabase Auth.
export const DEMO_PASSWORD = "password123";

export const KONDISI_CEPAT = ["Tenang", "Kooperatif", "Gelisah", "Agitasi", "Murung", "Stabil"];
export const PERKEMBANGAN_CEPAT = ["Membaik", "Stabil", "Belum ada perubahan", "Memburuk"];
