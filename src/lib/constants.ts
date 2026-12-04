import type { AuditAction, JenisKeluar, Ketergantungan, MasalahKeperawatan, PatientStatus, Role, Shift } from "@/types";

export const SHIFTS: { value: Shift; label: string; jam: string }[] = [
  { value: "pagi", label: "Pagi", jam: "07.00 – 14.00" },
  { value: "siang", label: "Siang", jam: "14.00 – 21.00" },
  { value: "malam", label: "Malam", jam: "21.00 – 07.00" },
];

export const SHIFT_LABEL: Record<Shift, string> = {
  pagi: "Shift Pagi",
  siang: "Shift Siang",
  malam: "Shift Malam",
};

export const STATUS_LABEL: Record<PatientStatus, string> = {
  dirawat: "Dirawat",
  persiapan_keluar: "Persiapan Keluar",
  sudah_keluar: "Sudah Keluar",
};

export const AKSI_LABEL: Record<AuditAction, string> = {
  tambah: "Tambah",
  edit: "Edit",
  update: "Update",
  discharge: "Discharge",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Kepala Ruangan",
  perawat: "Perawat",
};

// Hanya untuk mode demo (tanpa backend). Produksi memakai Supabase Auth.
export const DEMO_PASSWORD = "password123";

/** Identitas ruangan pada rekapitulasi dan laporan. */
export const NAMA_RUANG = "Jeumpa";
export const KAPASITAS_TEMPAT_TIDUR = 30;

export const MASALAH_LABEL: Record<MasalahKeperawatan, string> = {
  pk_rpk: "Perilaku Kekerasan",
  halusinasi: "Halusinasi",
  waham: "Waham",
  isos: "Isolasi Sosial",
  hdr: "Harga Diri Rendah",
  dpd: "Defisit Perawatan Diri",
  rbd: "Risiko Bunuh Diri",
};
/** Singkatan seperti pada rekapitulasi di Excel. */
export const MASALAH_SINGKAT: Record<MasalahKeperawatan, string> = {
  pk_rpk: "PK/RPK",
  halusinasi: "Halusinasi",
  waham: "Waham",
  isos: "ISOS",
  hdr: "HDR",
  dpd: "DPD",
  rbd: "RBD",
};
export const MASALAH_URUT: MasalahKeperawatan[] = ["pk_rpk", "halusinasi", "hdr", "isos", "waham", "rbd", "dpd"];

export const KETERGANTUNGAN_LABEL: Record<Ketergantungan, string> = {
  total: "Total",
  parsial: "Parsial",
  mandiri: "Mandiri",
};

export const JENIS_KELUAR_LABEL: Record<JenisKeluar, string> = {
  dropping: "Dropping",
  dijemput: "Dijemput",
  dipindahkan: "Dipindahkan",
  meninggal: "Meninggal",
};

/** DAS 1, 2, 3 = tanggal masuk RSJ + 42, 103, 179 hari (hari ke-43, 104, 180). */
export const DAS_OFFSET = [42, 103, 179] as const;
