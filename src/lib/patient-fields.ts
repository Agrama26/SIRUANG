import type { Ketergantungan, MasalahKeperawatan, Patient } from "@/types";
import type { PatientInput } from "./validations/patient";
import { isoToDateStr } from "./utils";

/** Nilai sederhana per field, dipakai untuk membandingkan data sebelum/sesudah (audit trail). */
export type Rec = Record<string, string | number | boolean>;

/** Field pasien yang dapat diubah lewat form (urutan = urutan di audit trail). */
export const PATIENT_KEYS = [
  "noRekamMedis",
  "nama",
  "umur",
  "desa",
  "kecamatan",
  "kabupaten",
  "dokter",
  "jaminan",
  "tanggalMasuk",
  "pindahanDari",
  "tanggalPindah",
  "masalahKeperawatan",
  "ketergantungan",
  "status",
  "perawatPJId",
];

/** Nama kolom di tabel `patients` (Supabase). */
export const PATIENT_COLUMN: Record<string, string> = {
  noRekamMedis: "no_rekam_medis",
  nama: "nama",
  umur: "umur",
  desa: "desa",
  kecamatan: "kecamatan",
  kabupaten: "kabupaten",
  dokter: "dokter",
  jaminan: "jaminan",
  tanggalMasuk: "tanggal_masuk",
  pindahanDari: "pindahan_dari",
  tanggalPindah: "tanggal_pindah",
  masalahKeperawatan: "masalah_keperawatan",
  ketergantungan: "ketergantungan",
  status: "status",
  perawatPJId: "perawat_pj_id",
};

const t = (v?: string | null) => (v ?? "").trim();

export function patientToRec(p: Patient): Rec {
  return {
    noRekamMedis: p.noRekamMedis,
    nama: p.nama,
    umur: p.umur,
    desa: t(p.desa),
    kecamatan: t(p.kecamatan),
    kabupaten: t(p.kabupaten),
    dokter: p.dokter,
    jaminan: t(p.jaminan),
    tanggalMasuk: isoToDateStr(p.tanggalMasuk),
    pindahanDari: t(p.pindahanDari),
    tanggalPindah: p.tanggalPindah ?? "",
    masalahKeperawatan: p.masalahKeperawatan ?? "",
    ketergantungan: p.ketergantungan ?? "",
    status: p.status,
    perawatPJId: p.perawatPJId ?? "",
  };
}

export function inputToRec(i: PatientInput): Rec {
  return {
    noRekamMedis: i.noRekamMedis.trim(),
    nama: i.nama.trim(),
    umur: i.umur,
    desa: t(i.desa),
    kecamatan: t(i.kecamatan),
    kabupaten: t(i.kabupaten),
    dokter: i.dokter.trim(),
    jaminan: t(i.jaminan),
    tanggalMasuk: i.tanggalMasuk,
    // Tanggal pindah hanya bermakna bila ada ruang asal.
    pindahanDari: t(i.pindahanDari),
    tanggalPindah: t(i.pindahanDari) ? (i.tanggalPindah ?? "") : "",
    masalahKeperawatan: i.masalahKeperawatan ?? "",
    ketergantungan: i.ketergantungan ?? "",
    status: i.status,
    perawatPJId: i.perawatPJId ?? "",
  };
}

/** Rec → field Patient (kecuali tanggalMasuk, status, perawatPJId yang ditangani pemanggil). */
export function recToFields(r: Rec) {
  const s = (k: string) => (r[k] === "" || r[k] === undefined ? undefined : String(r[k]));
  return {
    noRekamMedis: String(r.noRekamMedis),
    nama: String(r.nama),
    umur: Number(r.umur),
    desa: s("desa"),
    kecamatan: s("kecamatan"),
    kabupaten: s("kabupaten"),
    dokter: String(r.dokter),
    jaminan: s("jaminan"),
    pindahanDari: s("pindahanDari"),
    tanggalPindah: s("tanggalPindah"),
    masalahKeperawatan: s("masalahKeperawatan") as MasalahKeperawatan | undefined,
    ketergantungan: s("ketergantungan") as Ketergantungan | undefined,
  };
}

/** Nilai kosong ("") disimpan sebagai NULL di database. */
export const nullIfBlank = (v: string | number | boolean | undefined) => (v === "" || v === undefined ? null : v);
