"use client";

import { createContext, useContext } from "react";
import type { AuditLog, DailyReport, Patient, Role, ShiftNote, User } from "@/types";
import type { DischargeInput } from "@/lib/validations/discharge";
import type { PatientInput } from "@/lib/validations/patient";
import type { ReportInput, ShiftNoteInput } from "@/lib/validations/report";
import type { UserInput } from "@/lib/validations/user";

/** Mode dummy mengembalikan nilai langsung, mode Supabase mengembalikan Promise. Pemanggil selalu `await`. */
export type MaybePromise<T> = T | Promise<T>;

export type LoginResult = { ok: true } | { ok: false; error: string };

export interface DataContextValue {
  ready: boolean;
  currentUser: User | null;
  users: User[];
  patients: Patient[];
  reports: DailyReport[];
  shiftNotes: ShiftNote[];
  auditLogs: AuditLog[];
  login: (email: string, password: string) => MaybePromise<LoginResult>;
  logout: () => MaybePromise<void>;
  addPatient: (input: PatientInput) => MaybePromise<Patient>;
  /** Mengembalikan jumlah field yang berubah (0 = tidak ada perubahan). */
  updatePatient: (id: string, input: PatientInput) => MaybePromise<number>;
  /** Pasien keluar: data tidak dihapus, hanya status, tanggal, dan keterangan keluar. */
  dischargePatient: (id: string, input: DischargeInput) => MaybePromise<void>;
  /** Membuat laporan baru atau memperbarui laporan pada pasien + tanggal + shift yang sama. */
  saveReport: (input: ReportInput) => MaybePromise<DailyReport>;
  /** Catatan operan + tim dinas satu shift (dibuat atau diperbarui). */
  saveShiftNote: (input: ShiftNoteInput) => MaybePromise<ShiftNote>;
  addUser: (input: UserInput & { password: string }) => MaybePromise<void>;
  updateUser: (id: string, patch: { nama?: string; role?: Role; aktif?: boolean }) => MaybePromise<number>;
  changePassword: (current: string, next: string) => MaybePromise<void>;
}

export const DataContext = createContext<DataContextValue | null>(null);

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData harus dipakai di dalam DataProvider");
  return ctx;
}
