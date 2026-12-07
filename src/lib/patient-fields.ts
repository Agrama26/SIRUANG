import type { Ketergantungan, MasalahKeperawatan, Patient, RencanaKeluar } from "@/types";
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
  "kelompok",
  "tanggalMasuk",
  "pindahanDari",
  "tanggalPindah",
  "masalahKeperawatan",
  "ketergantungan",
  "status",
  "rencanaKeluar",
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
  kelompok: "kelompok",
  tanggalMasuk: "tanggal_masuk",
  pindahanDari: "pindahan_dari",
  tanggalPindah: "tanggal_pindah",
  masalahKeperawatan: "masalah_keperawatan",
  ketergantungan: "ketergantungan",
  status: "status",
  rencanaKeluar: "rencana_keluar",
  perawatPJId: "perawat_pj_id",
};

/** Urutan tetap agar perbandingan sebelum/sesudah tidak terpengaruh urutan klik. */
const ORDER = ["pk_rpk", "halusinasi", "hdr", "isos", "waham", "rbd", "dpd"];
export const joinMasalah = (m?: string[]) => ORDER.filter((k) => m?.includes(k)).join(",");
export const splitMasalah = (s?: string): MasalahKeperawatan[] | undefined =>
  s ? (ORDER.filter((k) => s.split(",").includes(k)) as MasalahKeperawatan[]) : undefined;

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
    kelompok: p.kelompok ? String(p.kelompok) : "",
    tanggalMasuk: isoToDateStr(p.tanggalMasuk),
    pindahanDari: t(p.pindahanDari),
    tanggalPindah: p.tanggalPindah ?? "",
    masalahKeperawatan: joinMasalah(p.masalahKeperawatan),
    ketergantungan: p.ketergantungan ?? "",
    status: p.status,
    rencanaKeluar: p.status === "persiapan_keluar" ? (p.rencanaKeluar ?? "") : "",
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
    kelompok: i.kelompok ?? "",
    tanggalMasuk: i.tanggalMasuk,
    // Tanggal pindah hanya bermakna bila ada ruang asal.
    pindahanDari: t(i.pindahanDari),
    tanggalPindah: t(i.pindahanDari) ? (i.tanggalPindah ?? "") : "",
    masalahKeperawatan: joinMasalah(i.masalahKeperawatan),
    ketergantungan: i.ketergantungan ?? "",
    status: i.status,
    rencanaKeluar: i.status === "persiapan_keluar" ? (i.rencanaKeluar ?? "") : "",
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
    kelompok: s("kelompok") ? Number(s("kelompok")) : undefined,
    pindahanDari: s("pindahanDari"),
    tanggalPindah: s("tanggalPindah"),
    masalahKeperawatan: splitMasalah(s("masalahKeperawatan")),
    ketergantungan: s("ketergantungan") as Ketergantungan | undefined,
    rencanaKeluar: s("rencanaKeluar") as RencanaKeluar | undefined,
  };
}

/** Nilai kosong ("") disimpan sebagai NULL di database. */
export const nullIfBlank = (v: string | number | boolean | undefined) => (v === "" || v === undefined ? null : v);

/** Nilai kolom database untuk satu field (kolom masalah berupa array, kelompok berupa angka). */
export function recToColumn(field: string, r: Rec): unknown {
  const v = r[field];
  if (field === "masalahKeperawatan") return splitMasalah(String(v ?? "")) ?? null;
  if (field === "kelompok") return v === "" || v === undefined ? null : Number(v);
  return nullIfBlank(v);
}
