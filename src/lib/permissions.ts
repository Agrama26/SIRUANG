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

export function canWriteReport(
  user: User | null | undefined,
  patient: Patient,
  date: string,
  report?: DailyReport
): boolean {
  if (!user || !user.aktif) return false;
  if (patient.status === "sudah_keluar") return false;
  if (!isReportDateEditable(date)) return false;
  return !report || report.perawatId === user.id;
}
