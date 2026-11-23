import type { AuditLog, DailyReport, Patient, User } from "./index";

/** Bentuk seluruh data aplikasi (mode demo disimpan di localStorage). */
export interface DB {
  users: User[];
  patients: Patient[];
  reports: DailyReport[];
  auditLogs: AuditLog[];
  /** userId -> password. Hanya mode demo; produksi memakai Supabase Auth. */
  passwords: Record<string, string>;
}
