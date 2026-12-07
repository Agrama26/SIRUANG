import { KAPASITAS_TEMPAT_TIDUR, KETERGANTUNGAN_LABEL, MASALAH_LABEL, MASALAH_URUT } from "./constants";
import type { RekapBulanan } from "./ward";

/**
 * Formulir "Indikator Mutu Instalasi Rawat Inap" Ruang Jeumpa.
 * Baris dengan `otomatis` dihitung dari data pasien; sisanya diisi manual oleh kepala ruangan (kolom Capaian dibiarkan kosong).
 */
export interface BarisIndikator {
  no: string;
  indikator: string;
  standar: string;
  capaian: string;
  otomatis: boolean;
  /** Anak butir (a, b, c…) */
  sub?: boolean;
}

const fmt = (n: number | null, suffix = "") => (n === null ? "" : `${String(n).replace(".", ",")}${suffix}`);

export function barisIndikator(r: RekapBulanan): BarisIndikator[] {
  const o = (no: string, indikator: string, capaian: string, standar = "", sub = false): BarisIndikator => ({
    no,
    indikator,
    standar,
    capaian,
    otomatis: true,
    sub,
  });
  const m = (no: string, indikator: string, standar = "", sub = false): BarisIndikator => ({
    no,
    indikator,
    standar,
    capaian: "",
    otomatis: false,
    sub,
  });
  const n = (v: number) => String(v);

  return [
    o("1", "Kapasitas tempat tidur", n(KAPASITAS_TEMPAT_TIDUR)),
    o("2", "Pasien masuk", n(r.masuk)),
    o("3", "Pasien transfer:", ""),
    o("", "a. Internal", n(r.transferInternal), "", true),
    o("", "b. Eksternal", n(r.transferEksternal), "", true),
    o("4", "Pasien pulang", ""),
    o("", "a. Dijemput", n(r.dijemput), "", true),
    o("", "b. Dropping", n(r.dropping), "", true),
    o("", "c. Pulang paksa", n(r.pulangPaksa), "", true),
    m("5", "Kepatuhan petugas melakukan identifikasi pasien dg foto", "1"),
    m("6", "Kepatuhan waktu visite dokter Spesialis waktu 08.00 s/d 16.45 setiap hari kerja, kecuali Jumat 08.15 s/d 16.30", "≥ 80 %"),
    m("7", "Kepatuhan terhadap alur klinis (Clinical Pathway)", "≥ 80 %"),
    m("8", "Kepatuhan upaya pencegahan resiko pasien jatuh", "1"),
    o("9", "BOR", fmt(r.indikator.bor, " %"), "65 - 85%"),
    o("10", "LOS", fmt(r.indikator.los), "42"),
    o("11", "TOI", fmt(r.indikator.toi), "1-3"),
    o("12", "BTO", fmt(r.indikator.bto), "40-50"),
    o("13", "NDR (angka kematian > 48 jam)", fmt(r.indikator.ndr, " %"), "≤ 0.24 %"),
    m("14", "Kejadian infeksi nosokomial (> 72 jam dalam rawatan)", "≤ 1,5%"),
    m("", "a. Scabies", "", true),
    m("", "c. Plebitis", "", true),
    m("", "d. Infeksi saluran pernapasan", "", true),
    m("", "e. Infeksi saluran perkemihan", "", true),
    m("", "f. HIV/AIDS", "", true),
    m("15", "Tidak adanya kejadian pasien lari", "1"),
    m("16", "Tidak adanya kejadian pasien bunuh diri", "1"),
    o("16", "Kejadian pulang paksa", r.keluar > 0 ? `${r.pulangPaksa} (${fmt(Math.round((r.pulangPaksa / r.keluar) * 10000) / 100, " %")})` : "", "≤ 5%"),
    m("17", "Kepuasan pelanggan", "≥ 90 %"),
    m("18", "Lama rawatan pasien gangguan jiwa", "≤ 6 minggu"),
    m("19", "Kejadian pasien jatuh baik cedera maupun tidak cedera", "1"),
    m("21", "Pasien yang difiksasi > 4 jam", "1"),
    m("22", "Angka kepatuhan perawat melakukan komunikasi TBAK", "1"),
    m("23", "Insiden Keselamatan Pasien (IKP)"),
    m("", "a. KNC", "1", true),
    m("", "b. KTC", "1", true),
    m("", "c. KTD", "1", true),
    m("", "d. Sentinel", "1", true),
    o("24", "Masalah Keperawatan:", ""),
    ...MASALAH_URUT.map((k, i) => o("", `${String.fromCharCode(97 + i)}. ${MASALAH_LABEL[k]}`, n(r.masalah[k]), "", true)),
    o("25", "Tingkat ketergantungan pasien", ""),
    o("", `a. ${KETERGANTUNGAN_LABEL.total}`, n(r.ketergantungan.total), "", true),
    o("", `b. ${KETERGANTUNGAN_LABEL.parsial}`, n(r.ketergantungan.parsial), "", true),
    o("", `c. ${KETERGANTUNGAN_LABEL.mandiri}`, n(r.ketergantungan.mandiri), "", true),
    m("26", "Audit Dokumen"),
    m("", "a. Pengkajian", "1", true),
    m("", "c. Perencanaan", "1", true),
    m("", "d. Tindakan", "1", true),
    m("", "e. Evaluasi", "1", true),
    m("", "f. Dokumentasi", "1", true),
    m("27", "Indikator mutu tambahan di Ruang Akut (Seurune, Melati, Melur):"),
    m("", "a. Pelayanan psikiatri forensik (Visum)", "1", true),
    m("", "b. Kejadian re-admission dalam waktu ≤ 1 bulan", "1", true),
    m("", "c. Pasien yg terkendali dalam waktu ≤ 48 jam di ruang acute care", "1", true),
    m("", "d. Kelengkapan asesmen medis ranap dalam 24 jam", "1", true),
    m("", "e. Rata-rata pasien yang kembali ke perawatan intensif dengan kasus yang sama < 72 jam", "≤ 3%", true),
    m("", "f. Kepatuhan petugas dalam assessment risiko jatuh", "1", true),
    m("", "g. Angka kejadian fiksasi setelah dirawat lebih dari > 24 jam", "1", true),
    m("", "h. Pasien yang dirawat lebih dari > 10 hari di ruang akut", "1", true),
  ];
}
