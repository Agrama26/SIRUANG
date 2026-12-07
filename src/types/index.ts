export type Role = "admin" | "perawat";
export type Shift = "pagi" | "siang" | "malam";
export type PatientStatus = "dirawat" | "persiapan_keluar" | "sudah_keluar";
/** Masalah keperawatan utama (sesuai rekapitulasi ruang): PK/RPK, halusinasi, waham, ISOS, HDR, DPD, RBD. */
export type MasalahKeperawatan = "pk_rpk" | "halusinasi" | "waham" | "isos" | "hdr" | "dpd" | "rbd";
export type Ketergantungan = "total" | "parsial" | "mandiri";
export type JenisKeluar = "dropping" | "dijemput" | "dipindahkan" | "pulang_paksa" | "meninggal";
/** Rencana pulang pasien berstatus "Persiapan Keluar". */
export type RencanaKeluar = "dijemput" | "dropping";
export type AuditAction = "tambah" | "edit" | "update" | "discharge";
export type AuditEntity = "pasien" | "laporan" | "pengguna" | "operan";

export interface User {
  id: string;
  nama: string;
  email: string;
  role: Role;
  aktif: boolean;
}

export interface Patient {
  id: string;
  noRekamMedis: string;
  nama: string;
  umur: number;
  // Alamat
  desa?: string;
  kecamatan?: string;
  kabupaten?: string; // kabupaten / kota
  dokter: string; // DPJP (kode atau nama dokter)
  jaminan?: string; // BPJS / Umum / Lainnya
  kelompok?: number; // Kelompok perawatan 1–8
  tanggalMasuk: string; // ISO: tanggal masuk RSJ
  pindahanDari?: string; // ruang asal (mis. SERUNE), jika pasien pindahan
  tanggalPindah?: string; // yyyy-MM-dd: tanggal pindah ke ruang ini
  tanggalKeluar?: string; // ISO
  jenisKeluar?: JenisKeluar;
  tujuanPindah?: string; // ruang tujuan bila dipindahkan
  keteranganKeluar?: string; // keterangan bebas saat keluar
  rencanaKeluar?: RencanaKeluar; // bila status persiapan keluar
  masalahKeperawatan?: MasalahKeperawatan[]; // boleh lebih dari satu
  ketergantungan?: Ketergantungan;
  status: PatientStatus;
  perawatPJId?: string; // perawat penanggung jawab
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt?: string;
}

/** Laporan perkembangan satu pasien untuk satu shift (setiap shift = catatan tersendiri). */
export interface DailyReport {
  id: string;
  patientId: string;
  tanggal: string; // yyyy-MM-dd
  shift: Shift;
  kondisi: string; // kondisi umum & perilaku
  tandaVital: string; // TD, nadi, dll.
  terapi: string; // terapi / tindakan medis
  tindakLanjut: string; // status administrasi & tindak lanjut (SEP, konsul DPJP, dll.)
  catatan: string; // catatan tambahan (opsional)
  perawatId: string;
  createdAt: string;
  updatedAt?: string;
}

/** Catatan operan & tim dinas untuk satu shift pada satu tanggal. */
export interface ShiftNote {
  id: string;
  tanggal: string; // yyyy-MM-dd
  shift: Shift;
  timDinas: string; // nama perawat dinas (D/P, D/S, D/M)
  catatan: string; // catatan operan ruangan (note)
  perawatId: string; // pengisi / pengubah terakhir
  createdAt: string;
  updatedAt?: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userNama: string;
  userRole: Role;
  aksi: AuditAction;
  entitas: AuditEntity;
  entitasId: string;
  patientId?: string;
  patientNama?: string;
  field?: string; // data yang berubah
  nilaiSebelum?: string;
  nilaiSesudah?: string;
  deskripsi: string;
  waktu: string; // ISO
}
