import type { AuditAction, AuditEntity, AuditLog, User } from "@/types";
import { JENIS_KELUAR_LABEL, KETERGANTUNGAN_LABEL, MASALAH_SINGKAT, ROLE_LABEL, STATUS_LABEL } from "./constants";
import { formatTanggal, uid } from "./utils";

/**
 * Helper pencatatan audit trail.
 * Audit log bersifat append-only: modul ini sengaja tidak menyediakan fungsi ubah/hapus.
 */

export const FIELD_LABEL: Record<string, string> = {
  noRekamMedis: "No. Rekam Medis",
  nama: "Nama",
  umur: "Umur",
  desa: "Desa",
  kecamatan: "Kecamatan",
  kabupaten: "Kabupaten / Kota",
  dokter: "DPJP",
  jaminan: "Jaminan",
  kelompok: "Kelompok",
  rencanaKeluar: "Rencana Keluar",
  tanggalMasuk: "Tanggal Masuk",
  pindahanDari: "Pindahan Dari",
  tanggalPindah: "Tanggal Pindah",
  tanggalKeluar: "Tanggal Keluar",
  masalahKeperawatan: "Masalah Keperawatan",
  ketergantungan: "Tingkat Ketergantungan",
  status: "Status",
  perawatPJId: "Perawat Penanggung Jawab",
  kondisi: "Kondisi Umum & Perilaku",
  tandaVital: "Tanda Vital",
  terapi: "Terapi / Tindakan",
  tindakLanjut: "Status Administrasi & Tindak Lanjut",
  catatan: "Catatan Tambahan",
  timDinas: "Tim Dinas",
  role: "Role",
  aktif: "Status Akun",
  email: "Email",
};

/** "halusinasi,waham" → "Halusinasi, Waham". */
export const masalahText = (csv: string) =>
  csv
    .split(",")
    .map((k) => MASALAH_SINGKAT[k as keyof typeof MASALAH_SINGKAT] ?? k)
    .join(", ");

export function formatNilai(field: string, value: unknown): string {
  if (value === undefined || value === null || value === "") return "—";
  switch (field) {
    case "status":
      return STATUS_LABEL[value as keyof typeof STATUS_LABEL] ?? String(value);
    case "masalahKeperawatan":
      return masalahText(String(value));
    case "kelompok":
      return `Kelompok ${value}`;
    case "rencanaKeluar":
      return JENIS_KELUAR_LABEL[value as keyof typeof JENIS_KELUAR_LABEL] ?? String(value);
    case "ketergantungan":
      return KETERGANTUNGAN_LABEL[value as keyof typeof KETERGANTUNGAN_LABEL] ?? String(value);
    case "tanggalMasuk":
    case "tanggalPindah":
    case "tanggalKeluar":
      return formatTanggal(String(value));
    case "aktif":
      return value ? "Aktif" : "Nonaktif";
    case "role":
      return ROLE_LABEL[value as keyof typeof ROLE_LABEL] ?? String(value);
    default:
      return String(value);
  }
}

export interface Change {
  field: string;
  before: unknown;
  after: unknown;
}

const norm = (v: unknown) => (v === undefined || v === null ? "" : String(v));

export function diffObjects(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  keys: string[]
): Change[] {
  return keys
    .filter((k) => norm(before[k]) !== norm(after[k]))
    .map((k) => ({ field: k, before: before[k], after: after[k] }));
}

/** Data klinis (masalah keperawatan, ketergantungan, status) dicatat sebagai "update"; data administratif sebagai "edit". */
const KLINIS = new Set(["masalahKeperawatan", "ketergantungan", "status", "kelompok", "rencanaKeluar"]);
export function aksiUntukField(field: string): AuditAction {
  return KLINIS.has(field) ? "update" : "edit";
}

export function buildLog(
  actor: User,
  p: {
    aksi: AuditAction;
    entitas: AuditEntity;
    entitasId: string;
    patientId?: string;
    patientNama?: string;
    field?: string;
    before?: string;
    after?: string;
    deskripsi: string;
    waktu?: string;
  }
): AuditLog {
  return {
    id: uid("a"),
    userId: actor.id,
    userNama: actor.nama,
    userRole: actor.role,
    aksi: p.aksi,
    entitas: p.entitas,
    entitasId: p.entitasId,
    patientId: p.patientId,
    patientNama: p.patientNama,
    field: p.field,
    nilaiSebelum: p.before,
    nilaiSesudah: p.after,
    deskripsi: p.deskripsi,
    waktu: p.waktu ?? new Date().toISOString(),
  };
}

/** Jenis aktivitas untuk filter Audit Trail. */
export type KategoriAudit = "tambah_pasien" | "edit_data" | "laporan" | "operan" | "discharge" | "kelompok" | "akun";

export const KATEGORI_AUDIT_LABEL: Record<KategoriAudit, string> = {
  tambah_pasien: "Tambah Pasien",
  edit_data: "Edit Data Pasien",
  laporan: "Isi / Ubah Laporan Shift",
  operan: "Catatan Operan & Tim Dinas",
  discharge: "Mutasi / Discharge",
  kelompok: "Ubah Kelompok",
  akun: "Akun Pengguna",
};

export function kategoriAudit(l: Pick<AuditLog, "entitas" | "aksi" | "field">): KategoriAudit {
  if (l.entitas === "laporan") return "laporan";
  if (l.entitas === "operan") return "operan";
  if (l.entitas === "pengguna") return "akun";
  if (l.aksi === "discharge") return "discharge";
  if (l.aksi === "tambah") return "tambah_pasien";
  if (l.field === "Kelompok") return "kelompok";
  return "edit_data";
}
