export type Role = "admin" | "perawat";
export type Shift = "pagi" | "siang" | "malam";
export type PatientStatus = "dirawat" | "persiapan_keluar" | "sudah_keluar";
/** Masalah keperawatan utama (sesuai rekapitulasi ruang): PK/RPK, halusinasi, waham, ISOS, HDR, DPD, RBD. */
export type MasalahKeperawatan = "pk_rpk" | "halusinasi" | "waham" | "isos" | "hdr" | "dpd" | "rbd";
export type Ketergantungan = "total" | "parsial" | "mandiri";
export type JenisKeluar = "dropping" | "dijemput" | "dipindahkan" | "meninggal";
export type AuditAction = "tambah" | "edit" | "update" | "discharge";
export type AuditEntity = "pasien" | "laporan" | "pengguna";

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
  jaminan?: string;
  tanggalMasuk: string; // ISO: tanggal masuk RSJ
  pindahanDari?: string; // ruang asal (mis. SERUNE), jika pasien pindahan
  tanggalPindah?: string; // yyyy-MM-dd: tanggal pindah ke ruang ini
  tanggalKeluar?: string; // ISO
  jenisKeluar?: JenisKeluar;
  tujuanPindah?: string; // ruang tujuan bila dipindahkan
  masalahKeperawatan?: MasalahKeperawatan;
  ketergantungan?: Ketergantungan;
  status: PatientStatus;
  perawatPJId?: string; // perawat penanggung jawab
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt?: string;
}

/** Laporan rawatan: satu catatan bebas per pasien per shift (sama seperti buku Laporan Rawatan). */
export interface DailyReport {
  id: string;
  patientId: string;
  tanggal: string; // yyyy-MM-dd
  shift: Shift;
  catatan: string;
  perawatId: string;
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
