import type { AuditAction, AuditEntity, AuditLog, DailyReport, Gender, Patient, PatientStatus, Role, Shift, User } from "@/types";
import { ROLE_LABEL, STATUS_LABEL } from "@/lib/constants";
import { formatTanggal } from "@/lib/utils";

/* Bentuk baris tabel di Supabase (snake_case). */
export interface ProfileRow {
  id: string;
  nama: string;
  email: string;
  role: Role;
  aktif: boolean;
}

export interface PatientRow {
  id: string;
  no_rekam_medis: string;
  nama: string;
  jenis_kelamin: Gender;
  umur: number;
  tanggal_masuk: string;
  tanggal_keluar: string | null;
  diagnosis: string;
  dokter: string;
  kamar: string;
  status: PatientStatus;
  perawat_pj_id: string | null;
  created_by: string;
  created_at: string;
  updated_by: string | null;
  updated_at: string | null;
}

export interface ReportRow {
  id: string;
  patient_id: string;
  tanggal: string;
  shift: Shift;
  kondisi: string;
  keluhan: string;
  tindakan: string;
  perkembangan: string;
  catatan: string | null;
  perawat_id: string;
  created_at: string;
  updated_at: string | null;
}

export interface AuditRow {
  id: string;
  user_id: string;
  user_nama: string;
  user_role: Role;
  aksi: AuditAction;
  entitas: string;
  entitas_id: string;
  patient_id: string | null;
  patient_nama: string | null;
  field: string | null;
  nilai_sebelum: string | null;
  nilai_sesudah: string | null;
  deskripsi: string;
  waktu: string;
}

export const mapProfile = (r: ProfileRow): User => ({
  id: r.id,
  nama: r.nama,
  email: r.email,
  role: r.role,
  aktif: r.aktif,
});

export const mapPatient = (r: PatientRow): Patient => ({
  id: r.id,
  noRekamMedis: r.no_rekam_medis,
  nama: r.nama,
  jenisKelamin: r.jenis_kelamin,
  umur: r.umur,
  tanggalMasuk: r.tanggal_masuk,
  tanggalKeluar: r.tanggal_keluar ?? undefined,
  diagnosis: r.diagnosis,
  dokter: r.dokter,
  kamar: r.kamar,
  status: r.status,
  perawatPJId: r.perawat_pj_id ?? undefined,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedBy: r.updated_by ?? undefined,
  updatedAt: r.updated_at ?? undefined,
});

export const mapReport = (r: ReportRow): DailyReport => ({
  id: r.id,
  patientId: r.patient_id,
  tanggal: r.tanggal,
  shift: r.shift,
  kondisi: r.kondisi,
  keluhan: r.keluhan,
  tindakan: r.tindakan,
  perkembangan: r.perkembangan,
  catatan: r.catatan ?? undefined,
  perawatId: r.perawat_id,
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? undefined,
});

/** Trigger database menyimpan nilai mentah (mis. "persiapan_keluar", UUID); di sini diubah agar mudah dibaca. */
function humanize(field: string | undefined, value: string | null, nameOf: (id: string) => string | undefined) {
  if (value === null) return undefined;
  switch (field) {
    case "Status":
      return STATUS_LABEL[value as PatientStatus] ?? value;
    case "Role":
      return ROLE_LABEL[value as Role] ?? value;
    case "Jenis Kelamin":
      return value === "L" ? "Laki-laki" : value === "P" ? "Perempuan" : value;
    case "Tanggal Masuk":
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatTanggal(value) : value;
    case "Perawat Penanggung Jawab":
      return nameOf(value) ?? "—";
    default:
      return value;
  }
}

export function mapAudit(r: AuditRow, nameOf: (id: string) => string | undefined): AuditLog {
  const field = r.field ?? undefined;
  return {
    id: r.id,
    userId: r.user_id,
    userNama: r.user_nama,
    userRole: r.user_role,
    aksi: r.aksi,
    entitas: r.entitas as AuditEntity,
    entitasId: r.entitas_id,
    patientId: r.patient_id ?? undefined,
    patientNama: r.patient_nama ?? undefined,
    field,
    nilaiSebelum: humanize(field, r.nilai_sebelum, nameOf),
    nilaiSesudah: humanize(field, r.nilai_sesudah, nameOf),
    deskripsi: r.deskripsi,
    waktu: r.waktu,
  };
}
