import type { DailyReport, Patient, User } from "@/types";
import { addDaysStr, todayStr } from "./utils";

export const isAdmin = (user: User | null | undefined) => user?.role === "admin";

/** Admin boleh mengelola semua pasien aktif; perawat hanya pasien yang menjadi tanggung jawabnya. */
export function canManagePatient(user: User | null | undefined, patient: Patient): boolean {
  if (!user || patient.status === "sudah_keluar") return false;
  return user.role === "admin" || patient.perawatPJId === user.id;
}

/** Laporan hanya dapat diisi/diubah untuk hari ini dan kemarin (agar shift malam bisa dilengkapi setelah tengah malam). */
export function isReportDateEditable(date: string): boolean {
  const today = todayStr();
  return date === today || date === addDaysStr(today, -1);
}

/** Perawat dan admin dapat mengisi laporan; laporan yang sudah ada hanya dapat diubah oleh penulisnya (perawat) atau admin. */
export function canWriteReport(
  user: User | null | undefined,
  patient: Patient,
  date: string,
  report?: DailyReport
): boolean {
  if (!user) return false;
  if (patient.status === "sudah_keluar") return false;
  if (!isReportDateEditable(date)) return false;
  // Admin dapat mengisi dan mengedit laporan siapapun
  if (user.role === "admin") return true;
  // Perawat hanya dapat mengisi laporan baru atau mengubah laporan miliknya sendiri
  if (user.role !== "perawat") return false;
  return !report || report.perawatId === user.id;
}
