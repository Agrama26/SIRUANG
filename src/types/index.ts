export type Role = "admin" | "perawat";
export type Shift = "pagi" | "siang" | "malam";
export type PatientStatus = "dirawat" | "persiapan_keluar" | "sudah_keluar";
export type Gender = "L" | "P";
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
  jenisKelamin: Gender;
  umur: number;
  tanggalMasuk: string; // ISO
  tanggalKeluar?: string; // ISO
  diagnosis: string;
  dokter: string;
  kamar: string; // kamar / tempat tidur
  status: PatientStatus;
  perawatPJId?: string; // perawat penanggung jawab
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface DailyReport {
  id: string;
  patientId: string;
  tanggal: string; // yyyy-MM-dd
  shift: Shift;
  kondisi: string;
  keluhan: string;
  tindakan: string;
  perkembangan: string;
  catatan?: string;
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
