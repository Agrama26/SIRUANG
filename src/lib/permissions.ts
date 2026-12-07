import type { DailyReport, Patient, User } from "@/types";
import { addDaysStr, isoToDateStr, todayStr } from "./utils";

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

/**
 * Perawat dan kepala ruangan sama-sama dapat mengisi laporan shift.
 * Laporan yang sudah ada hanya dapat diubah penulisnya (admin tidak menimpa laporan perawat).
 */
/** Catatan operan & tim dinas: perawat maupun kepala ruangan, hanya untuk hari ini dan kemarin. */
export function canWriteShiftNote(user: User | null | undefined, date: string): boolean {
  return Boolean(user?.aktif) && isReportDateEditable(date);
}

export function canWriteReport(
  user: User | null | undefined,
  patient: Patient,
  date: string,
  report?: DailyReport
): boolean {
  if (!user || !user.aktif) return false;
  // Pasien yang sudah keluar masih dapat dilaporkan sampai hari ia keluar (catatan shift pada hari keluar).
  if (patient.status === "sudah_keluar" && !(patient.tanggalKeluar && isoToDateStr(patient.tanggalKeluar) >= date)) return false;
  if (!isReportDateEditable(date)) return false;
  return !report || report.perawatId === user.id;
}
