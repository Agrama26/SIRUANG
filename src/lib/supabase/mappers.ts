import type {
  AuditAction,
  AuditEntity,
  AuditLog,
  DailyReport,
  JenisKeluar,
  Ketergantungan,
  MasalahKeperawatan,
  Patient,
  PatientStatus,
  RencanaKeluar,
  ShiftNote,
  Role,
  Shift,
  User,
} from "@/types";
import { JENIS_KELUAR_LABEL, KETERGANTUNGAN_LABEL, ROLE_LABEL, STATUS_LABEL } from "@/lib/constants";
import { masalahText } from "@/lib/audit";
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
  umur: number;
  desa: string | null;
  kecamatan: string | null;
  kabupaten: string | null;
  dokter: string;
  jaminan: string | null;
  kelompok: number | null;
  tanggal_masuk: string;
  pindahan_dari: string | null;
  tanggal_pindah: string | null;
  tanggal_keluar: string | null;
  jenis_keluar: JenisKeluar | null;
  tujuan_pindah: string | null;
  keterangan_keluar: string | null;
  rencana_keluar: RencanaKeluar | null;
  masalah_keperawatan: MasalahKeperawatan[] | null;
  ketergantungan: Ketergantungan | null;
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
  catatan: string | null;
  tanda_vital?: string | null;
  terapi?: string | null;
  tindak_lanjut?: string | null;
  // Kolom lama (sebelum format Laporan Rawatan); hanya dibaca agar laporan lama tetap tampil.
  kondisi?: string | null;
  keluhan?: string | null;
  tindakan?: string | null;
  perkembangan?: string | null;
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
  umur: r.umur,
  desa: r.desa ?? undefined,
  kecamatan: r.kecamatan ?? undefined,
  kabupaten: r.kabupaten ?? undefined,
  dokter: r.dokter,
  jaminan: r.jaminan ?? undefined,
  kelompok: r.kelompok ?? undefined,
  tanggalMasuk: r.tanggal_masuk,
  pindahanDari: r.pindahan_dari ?? undefined,
  tanggalPindah: r.tanggal_pindah ?? undefined,
  tanggalKeluar: r.tanggal_keluar ?? undefined,
  jenisKeluar: r.jenis_keluar ?? undefined,
  tujuanPindah: r.tujuan_pindah ?? undefined,
  keteranganKeluar: r.keterangan_keluar ?? undefined,
  rencanaKeluar: r.rencana_keluar ?? undefined,
  masalahKeperawatan: r.masalah_keperawatan && r.masalah_keperawatan.length > 0 ? r.masalah_keperawatan : undefined,
  ketergantungan: r.ketergantungan ?? undefined,
  status: r.status,
  perawatPJId: r.perawat_pj_id ?? undefined,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedBy: r.updated_by ?? undefined,
  updatedAt: r.updated_at ?? undefined,
});

/** Isi lama (keluhan/tindakan/perkembangan) dari sebelum format baru digabung ke catatan tambahan agar tetap terbaca. */
function catatanLama(r: ReportRow): string {
  if (r.catatan) return r.catatan;
  const parts: [string, string | null | undefined][] = [
    ["Keluhan", r.keluhan],
    ["Tindakan", r.tindakan],
    ["Perkembangan", r.perkembangan],
  ];
  return parts
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

export const mapReport = (r: ReportRow): DailyReport => ({
  id: r.id,
  patientId: r.patient_id,
  tanggal: r.tanggal,
  shift: r.shift,
  kondisi: r.kondisi ?? "",
  tandaVital: r.tanda_vital ?? "",
  terapi: r.terapi ?? "",
  tindakLanjut: r.tindak_lanjut ?? "",
  catatan: catatanLama(r),
  perawatId: r.perawat_id,
  createdAt: r.created_at,
  updatedAt: r.updated_at ?? undefined,
});

export interface ShiftNoteRow {
  id: string;
  tanggal: string;
  shift: Shift;
  tim_dinas: string | null;
  catatan: string | null;
  perawat_id: string;
  created_at: string;
  updated_at: string | null;
}

export const mapShiftNote = (r: ShiftNoteRow): ShiftNote => ({
  id: r.id,
  tanggal: r.tanggal,
  shift: r.shift,
  timDinas: r.tim_dinas ?? "",
  catatan: r.catatan ?? "",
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
    case "Masalah Keperawatan":
      return masalahText(value);
    case "Kelompok":
      return `Kelompok ${value}`;
    case "Rencana Keluar":
      return JENIS_KELUAR_LABEL[value as JenisKeluar] ?? value;
    case "Tingkat Ketergantungan":
      return KETERGANTUNGAN_LABEL[value as Ketergantungan] ?? value;
    case "Tanggal Masuk":
    case "Tanggal Pindah":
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
