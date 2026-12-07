import { differenceInCalendarDays, getDaysInMonth, parseISO } from "date-fns";
import type { JenisKeluar, Ketergantungan, MasalahKeperawatan, Patient, Shift } from "@/types";
import { DAS_HARI_KE, DAS_OFFSET, DAS_PERINGATAN_HARI, KAPASITAS_TEMPAT_TIDUR } from "./constants";
import { addDaysStr, isoToDateStr, toDateStr, todayStr } from "./utils";

/**
 * Perhitungan ruangan yang mengikuti Excel "Rekapitulasi Pasien" dan "Laporan Rawatan":
 *  - Hari rawat dihitung per tanggal; HARI KELUAR TIDAK DIHITUNG (pasien keluar tgl 14 → hari rawat terakhir tgl 13).
 *  - Pasien dihitung masuk ruangan pada tanggal pindah (pasien pindahan) atau tanggal masuk RSJ.
 *  - BOR = hari rawat / (tempat tidur × hari), LOS = hari rawat / pasien keluar,
 *    TOI = (tempat tidur × hari − hari rawat) / pasien keluar, BTO = pasien keluar / tempat tidur.
 */

/** Tanggal (yyyy-MM-dd) pasien mulai dirawat di ruangan ini. */
export const startDate = (p: Patient): string => p.tanggalPindah ?? isoToDateStr(p.tanggalMasuk);

/** Tanggal (yyyy-MM-dd) pasien keluar dari ruangan, bila sudah keluar. */
export const endDate = (p: Patient): string | undefined => (p.tanggalKeluar ? isoToDateStr(p.tanggalKeluar) : undefined);

/** Apakah pasien dihitung sebagai hari rawat pada tanggal `d`. */
export const isPresent = (p: Patient, d: string): boolean => {
  const e = endDate(p);
  return startDate(p) <= d && (e === undefined || d < e);
};

/** Pasien yang tampil di lembar laporan pada tanggal `d` (termasuk yang keluar pada hari itu). */
export const onRoster = (p: Patient, d: string): boolean => {
  const e = endDate(p);
  return startDate(p) <= d && (e === undefined || d <= e);
};

/** DAS 1, 2, 3: tanggal masuk RSJ + 42, 103, 179 hari. */
export const dasDates = (p: Patient): string[] => {
  const base = isoToDateStr(p.tanggalMasuk);
  return DAS_OFFSET.map((n) => addDaysStr(base, n));
};

/** Peringatan DAS 1/2/3: lewat (terlambat) atau mendekat (maksimal DAS_PERINGATAN_HARI hari lagi). */
export interface PeringatanDAS {
  patient: Patient;
  das: 1 | 2 | 3;
  hariKe: number;
  tanggal: string;
  /** Negatif = sudah lewat; 0 = hari ini; positif = sisa hari. */
  selisih: number;
}

export function peringatanDAS(patients: Patient[], today: string = todayStr(), batas: number = DAS_PERINGATAN_HARI): PeringatanDAS[] {
  const out: PeringatanDAS[] = [];
  for (const p of patients) {
    if (p.status === "sudah_keluar") continue;
    dasDates(p).forEach((tanggal, i) => {
      const selisih = differenceInCalendarDays(parseISO(tanggal), parseISO(today));
      if (selisih >= -batas && selisih <= batas) {
        out.push({ patient: p, das: (i + 1) as 1 | 2 | 3, hariKe: DAS_HARI_KE[i], tanggal, selisih });
      }
    });
  }
  return out.sort((a, b) => a.selisih - b.selisih || a.patient.nama.localeCompare(b.patient.nama, "id"));
}

/** Hari rawat ke-n sejak masuk RSJ (hari masuk = hari ke-1). */
export const hariKeRsj = (p: Patient, today: string = todayStr()): number =>
  differenceInCalendarDays(parseISO(today), parseISO(isoToDateStr(p.tanggalMasuk))) + 1;

/** Shift berdasarkan jam: pagi 07–14, siang 14–21, selebihnya malam. */
export function shiftOfIso(iso: string): Shift {
  const h = parseISO(iso).getHours();
  return h >= 7 && h < 14 ? "pagi" : h >= 14 && h < 21 ? "siang" : "malam";
}

/** Transfer ke rumah sakit lain dianggap eksternal; selain itu internal (antar ruang di RSJ). */
export const isTransferEksternal = (tujuan?: string): boolean => /^\s*(rs|rsu|rsud|rumah\s*sakit|puskesmas)\b/i.test(tujuan ?? "");

/** Keterangan keluar yang mudah dibaca, mis. "Dipindahkan ke SERUNE". */
export function keteranganKeluar(p: Patient): string {
  switch (p.jenisKeluar) {
    case "dropping":
      return "Dropping";
    case "dijemput":
      return "Dijemput";
    case "meninggal":
      return "Meninggal";
    case "pulang_paksa":
      return "Pulang paksa";
    case "dipindahkan":
      return p.tujuanPindah ? `Dipindahkan ke ${p.tujuanPindah}` : "Dipindahkan";
    default:
      return "—";
  }
}

/* ───────── Ringkasan harian (bagian bawah Laporan Rawatan) ───────── */

export interface RingkasanHarian {
  awal: number;
  pindahan: number;
  dipindahkan: number;
  dropping: number;
  dijemput: number;
  pulangPaksa: number;
  meninggal: number;
  total: number;
}

export function ringkasanHarian(patients: Patient[], date: string): RingkasanHarian {
  const r: RingkasanHarian = { awal: 0, pindahan: 0, dipindahkan: 0, dropping: 0, dijemput: 0, pulangPaksa: 0, meninggal: 0, total: 0 };
  for (const p of patients) {
    const s = startDate(p);
    const e = endDate(p);
    if (s < date && (e === undefined || e >= date)) r.awal++;
    if (s === date) r.pindahan++;
    if (e === date) {
      if (p.jenisKeluar === "dipindahkan") r.dipindahkan++;
      else if (p.jenisKeluar === "meninggal") r.meninggal++;
      else if (p.jenisKeluar === "dijemput") r.dijemput++;
      else if (p.jenisKeluar === "pulang_paksa") r.pulangPaksa++;
      else r.dropping++;
    }
  }
  r.total = r.awal + r.pindahan - r.dipindahkan - r.dropping - r.dijemput - r.pulangPaksa - r.meninggal;
  return r;
}

/* ───────── Ringkasan per shift (panel Rekap Sensus & Tim Dinas) ───────── */

export interface RingkasanShift extends Omit<RingkasanHarian, "total"> {
  /** Jumlah pasien di awal shift. */
  awalShift: number;
  /** Jumlah pasien di akhir shift. */
  akhirShift: number;
}

/**
 * Mutasi dibagi per shift memakai jam pencatatan: keluar → jam keluar; pindahan masuk → jam data dibuat bila dicatat
 * pada tanggal pindah, selain itu dianggap shift pagi.
 */
export function ringkasanShift(patients: Patient[], date: string): Record<Shift, RingkasanShift> {
  const order: Shift[] = ["pagi", "siang", "malam"];
  const kosong = (): RingkasanShift => ({ awal: 0, pindahan: 0, dipindahkan: 0, dropping: 0, dijemput: 0, pulangPaksa: 0, meninggal: 0, awalShift: 0, akhirShift: 0 });
  const out: Record<Shift, RingkasanShift> = { pagi: kosong(), siang: kosong(), malam: kosong() };
  const h = ringkasanHarian(patients, date);
  for (const p of patients) {
    if (startDate(p) === date) {
      const s = isoToDateStr(p.createdAt) === date ? shiftOfIso(p.createdAt) : "pagi";
      out[s].pindahan++;
    }
    if (endDate(p) === date && p.tanggalKeluar) {
      const s = shiftOfIso(p.tanggalKeluar);
      const o = out[s];
      if (p.jenisKeluar === "dipindahkan") o.dipindahkan++;
      else if (p.jenisKeluar === "meninggal") o.meninggal++;
      else if (p.jenisKeluar === "dijemput") o.dijemput++;
      else if (p.jenisKeluar === "pulang_paksa") o.pulangPaksa++;
      else o.dropping++;
    }
  }
  let berjalan = h.awal;
  for (const s of order) {
    const o = out[s];
    o.awal = h.awal;
    o.awalShift = berjalan;
    berjalan = berjalan + o.pindahan - o.dipindahkan - o.dropping - o.dijemput - o.pulangPaksa - o.meninggal;
    o.akhirShift = berjalan;
  }
  return out;
}

/* ───────── Rekapitulasi bulanan ───────── */

export interface BarisRekap {
  patient: Patient;
  /** Hari rawat per tanggal (indeks 0 = tanggal 1). */
  hari: boolean[];
  hariRawat: number;
  /** Pasien masuk ruangan pada bulan ini (pindahan / pasien baru). */
  masuk: boolean;
  /** Keterangan keluar bila keluar pada bulan ini. */
  keluar?: JenisKeluar;
}

export interface Indikator {
  bor: number | null; // persen
  los: number | null;
  toi: number | null;
  bto: number | null;
  /** Net Death Rate (%): pasien meninggal ÷ pasien keluar × 100. Seluruh kematian dihitung (lama rawat > 48 jam tidak dipisah). */
  ndr: number | null;
}

export interface RekapBulanan {
  ym: string;
  jumlahHari: number;
  hariTersedia: number;
  rows: BarisRekap[];
  perHari: number[];
  hariRawat: number;
  masuk: number;
  dijemput: number;
  dropping: number;
  pulangPaksa: number;
  transferInternal: number;
  transferEksternal: number;
  meninggal: number;
  /** Pasien pulang (dijemput + dropping + pulang paksa). */
  pulang: number;
  /** Seluruh pasien keluar: pulang + transfer + meninggal. */
  keluar: number;
  masalah: Record<MasalahKeperawatan, number>;
  ketergantungan: Record<Ketergantungan, number>;
  indikator: Indikator;
}

export const ymOf = (date: string): string => date.slice(0, 7);
export const bulanIni = (): string => ymOf(todayStr());

export function geserBulan(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  return toDateStr(new Date(y, m - 1 + n, 1)).slice(0, 7);
}

export function tanggalDalamBulan(ym: string): string[] {
  const n = getDaysInMonth(parseISO(`${ym}-01`));
  return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

export function rekapBulanan(
  patients: Patient[],
  ym: string,
  kapasitas: number = KAPASITAS_TEMPAT_TIDUR,
  today: string = todayStr()
): RekapBulanan {
  const dates = tanggalDalamBulan(ym);
  const first = dates[0];
  const last = dates[dates.length - 1];
  // Hanya hari yang sudah berjalan (hari ini ikut) yang dihitung; hari mendatang tidak dihitung sebagai hari rawat.
  const hariTersedia = ymOf(today) === ym ? Math.min(dates.length, Number(today.slice(8, 10))) : ym > ymOf(today) ? 0 : dates.length;

  const rows: BarisRekap[] = [];
  for (const p of patients) {
    const s = startDate(p);
    const e = endDate(p);
    const hari = dates.map((d) => d <= today && isPresent(p, d));
    const hariRawat = hari.filter(Boolean).length;
    const masuk = s >= first && s <= last;
    const keluarBulanIni = e !== undefined && e >= first && e <= last;
    if (hariRawat === 0 && !masuk && !keluarBulanIni) continue;
    rows.push({ patient: p, hari, hariRawat, masuk, keluar: keluarBulanIni ? p.jenisKeluar : undefined });
  }
  rows.sort((a, b) => startDate(a.patient).localeCompare(startDate(b.patient)) || a.patient.nama.localeCompare(b.patient.nama, "id"));

  const masalah = { pk_rpk: 0, halusinasi: 0, waham: 0, isos: 0, hdr: 0, dpd: 0, rbd: 0 } as Record<MasalahKeperawatan, number>;
  const ketergantungan = { total: 0, parsial: 0, mandiri: 0 } as Record<Ketergantungan, number>;
  let dijemput = 0;
  let dropping = 0;
  let pulangPaksa = 0;
  let transferInternal = 0;
  let transferEksternal = 0;
  let meninggal = 0;
  let masuk = 0;
  let hariRawat = 0;

  for (const r of rows) {
    hariRawat += r.hariRawat;
    if (r.masuk) masuk++;
    for (const m of r.patient.masalahKeperawatan ?? []) masalah[m]++;
    if (r.patient.ketergantungan) ketergantungan[r.patient.ketergantungan]++;
    if (r.keluar === "dijemput") dijemput++;
    else if (r.keluar === "dropping") dropping++;
    else if (r.keluar === "pulang_paksa") pulangPaksa++;
    else if (r.keluar === "meninggal") meninggal++;
    else if (r.keluar === "dipindahkan") {
      if (isTransferEksternal(r.patient.tujuanPindah)) transferEksternal++;
      else transferInternal++;
    }
  }

  const pulang = dijemput + dropping + pulangPaksa;
  const keluar = pulang + transferInternal + transferEksternal + meninggal;
  const tersedia = kapasitas * hariTersedia;

  return {
    ym,
    jumlahHari: dates.length,
    hariTersedia,
    rows,
    perHari: dates.map((d) => (d <= today ? patients.filter((p) => isPresent(p, d)).length : 0)),
    hariRawat,
    masuk,
    dijemput,
    dropping,
    pulangPaksa,
    transferInternal,
    transferEksternal,
    meninggal,
    pulang,
    keluar,
    masalah,
    ketergantungan,
    indikator: {
      bor: tersedia > 0 ? round((hariRawat / tersedia) * 100) : null,
      los: keluar > 0 ? round(hariRawat / keluar) : null,
      toi: keluar > 0 && tersedia > 0 ? round((tersedia - hariRawat) / keluar) : null,
      bto: kapasitas > 0 ? round(keluar / kapasitas, 3) : null,
      ndr: keluar > 0 ? round((meninggal / keluar) * 100) : null,
    },
  };
}
