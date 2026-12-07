import type { AuditLog, DailyReport, Patient, ShiftNote, User } from "./index";

/** Bentuk seluruh data aplikasi (mode demo disimpan di localStorage). */
export interface DB {
  users: User[];
  patients: Patient[];
  reports: DailyReport[];
  shiftNotes: ShiftNote[];
  auditLogs: AuditLog[];
  /** userId -> password. Hanya mode demo; produksi memakai Supabase Auth. */
  passwords: Record<string, string>;
}
