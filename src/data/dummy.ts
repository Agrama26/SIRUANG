import type { AuditLog, DailyReport, JenisKeluar, Patient, PatientStatus, ShiftNote, User } from "@/types";
import type { DB } from "@/types/db";
import { DEMO_PASSWORD, SHIFTS } from "@/lib/constants";
import { buildLog } from "@/lib/audit";
import { toDateStr } from "@/lib/utils";
import { keteranganKeluar } from "@/lib/ward";

/**
 * Data dummy mode demo. Semua tanggal dihitung relatif terhadap hari ini
 * sehingga dashboard selalu memiliki contoh "masuk/keluar hari ini".
 */

/** Waktu `daysAgo` hari lalu pada jam h:m. Tidak pernah melewati waktu sekarang. */
function at(daysAgo: number, h: number, m = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, m, 0, 0);
  if (d.getTime() > Date.now()) d.setTime(Date.now() - 60_000);
  return d.toISOString();
}

function dayStr(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return toDateStr(d);
}

export const USERS: User[] = [
  { id: "u-admin", nama: "Ns. Hj. Zahara, S.Kep", email: "kepala@siruang.id", role: "admin", aktif: true },
  { id: "u-maulida", nama: "Ns. Cut Maulida, S.Kep", email: "maulida@siruang.id", role: "perawat", aktif: true },
  { id: "u-rizki", nama: "Ns. Teuku Rizki, S.Kep", email: "rizki@siruang.id", role: "perawat", aktif: true },
  { id: "u-nurul", nama: "Ns. Nurul Hidayati, S.Kep", email: "nurul@siruang.id", role: "perawat", aktif: true },
  { id: "u-fadhli", nama: "Ns. Fadhli Akbar, S.Kep", email: "fadhli@siruang.id", role: "perawat", aktif: true },
  { id: "u-dewi", nama: "Ns. Dewi Sartika, S.Kep", email: "dewi@siruang.id", role: "perawat", aktif: false },
];

const NURSES = ["u-maulida", "u-rizki", "u-nurul", "u-fadhli"];

type When = [days: number, h: number, m?: number];

const NOTES = [
  "Tampak tenang, kooperatif. Obat oral diminum habis. Tidur cukup.",
  "Inj. Haloperidol 1 amp K/P IM jika TD > 100/60 mmHg.",
  "Resiko lari. Observasi ketat, pastikan pasien tidak sendirian di kamar mandi.",
  "Pasien tampak bingung dan bicara tidak nyambung. Mohon diobservasi.",
  "Mengikuti terapi aktivitas kelompok, mau berinteraksi dengan pasien lain.",
  "Gelisah ringan menjelang malam, dapat diarahkan dengan komunikasi terapeutik.",
  "Keluarga berkunjung, pasien tampak lebih tenang. SEP (-) Lap Case Manager (+).",
  "Makan habis 1 porsi, minum cukup. Mandi dibantu sebagian.",
  "Mendengar bisikan, mau menceritakan isi bisikan. Latihan menghardik dilakukan.",
  "Pasien menolak minum obat, dibujuk dan akhirnya mau. Pantau efek samping.",
];

const TANDA_VITAL = [
  "TD 120/80 mmHg, N 84 x/mnt, S 36,5 °C",
  "TD 110/70 mmHg, N 80 x/mnt, RR 20 x/mnt",
  "TD 130/90 mmHg, N 92 x/mnt, S 36,8 °C",
  "TD 100/70 mmHg, N 78 x/mnt, S 36,4 °C",
];
const TERAPI = [
  "Terapi oral sesuai instruksi DPJP, diminum habis.",
  "Inj. Haloperidol 1 amp IM K/P bila gelisah dan TD > 100/60 mmHg.",
  "Terapi oral diberikan, observasi efek samping ekstrapiramidal.",
  "Observasi fiksasi dilepas bertahap, ekstremitas baik.",
];
const TINDAK_LANJUT = [
  "SEP (-), lapor Case Manager (+).",
  "Rencana konsul DPJP hari Senin.",
  "Koordinasi PKRS untuk edukasi keluarga.",
  "Calon pindah ruang bila tenang 3 hari berturut-turut.",
  "Keluarga dihubungi, rencana penjemputan akhir pekan.",
];

interface Spec {
  id: string;
  rm: string;
  nama: string;
  umur: number;
  kab: string;
  dpjp: "FA" | "DS";
  masuk: When; // masuk RSJ
  pindah?: [days: number, dari: string]; // pindah ke ruangan ini
  masalah: Patient["masalahKeperawatan"];
  jaminan?: string;
  ketKeluar?: string;
  ket: Patient["ketergantungan"];
  status: PatientStatus;
  pj: string;
  keluar?: [days: number, jenis: JenisKeluar, tujuan?: string];
}

const SPECS: Spec[] = [
  { id: "p-101", rm: "26101", nama: "Muhammad Iqbal", umur: 34, kab: "Banda Aceh", dpjp: "DS", masuk: [70, 9], masalah: ["halusinasi", "isos"], ket: "mandiri", status: "dirawat", pj: "u-maulida" },
  { id: "p-102", rm: "26102", nama: "Nurhayati", umur: 41, kab: "Aceh Besar", dpjp: "FA", masuk: [62, 10], masalah: ["hdr"], ket: "mandiri", status: "dirawat", pj: "u-nurul" },
  { id: "p-103", rm: "26103", nama: "Teuku Faisal", umur: 27, kab: "Pidie", dpjp: "FA", masuk: [58, 8], masalah: ["pk_rpk"], ket: "mandiri", status: "persiapan_keluar", pj: "u-rizki" },
  { id: "p-104", rm: "26104", nama: "Cut Rahmah", umur: 52, kab: "Bireuen", dpjp: "DS", masuk: [47, 11], masalah: ["waham", "halusinasi"], ket: "parsial", status: "dirawat", pj: "u-maulida" },
  { id: "p-105", rm: "26105", nama: "Zulkifli", umur: 45, kab: "Aceh Utara", dpjp: "DS", masuk: [33, 14], pindah: [20, "SERUNE"], masalah: ["pk_rpk", "rbd"], ket: "mandiri", status: "dirawat", pj: "u-fadhli" },
  { id: "p-106", rm: "26106", nama: "Rini Marlina", umur: 23, kab: "Banda Aceh", dpjp: "FA", masuk: [26, 13], pindah: [18, "SERUNE"], masalah: ["isos"], ket: "mandiri", status: "dirawat", pj: "u-nurul" },
  { id: "p-107", rm: "26107", nama: "Bustami (Pasung)", umur: 58, kab: "Lhokseumawe", dpjp: "FA", masuk: [90, 9], masalah: ["dpd"], ket: "total", status: "persiapan_keluar", pj: "u-rizki" },
  { id: "p-108", rm: "26108", nama: "Salsabila Putri", umur: 19, kab: "Aceh Tamiang", dpjp: "DS", masuk: [3, 7], pindah: [2, "MELUR"], masalah: ["halusinasi"], ket: "mandiri", status: "dirawat", pj: "u-maulida" },
  { id: "p-109", rm: "26109", nama: "Azhari", umur: 36, kab: "Aceh Timur", dpjp: "FA", masuk: [15, 15], pindah: [9, "SERUNE"], masalah: ["rbd"], ket: "mandiri", status: "dirawat", pj: "u-rizki" },
  { id: "p-110", rm: "26110", nama: "Marlina", umur: 29, kab: "Aceh Barat", dpjp: "DS", masuk: [21, 10], pindah: [8, "SERUNE"], masalah: ["hdr"], ket: "mandiri", status: "dirawat", pj: "u-fadhli" },
  { id: "p-111", rm: "26111", nama: "Syarifuddin", umur: 49, kab: "Pidie Jaya", dpjp: "FA", masuk: [120, 9], masalah: ["halusinasi", "dpd"], ket: "parsial", status: "dirawat", pj: "u-nurul" },
  { id: "p-112", rm: "26112", nama: "Cut Nyak Dien", umur: 38, kab: "Aceh Selatan", dpjp: "DS", masuk: [44, 10], masalah: ["isos"], ket: "mandiri", status: "dirawat", pj: "u-rizki" },
  { id: "p-113", rm: "26113", nama: "Rahmat Hidayat", umur: 31, kab: "Langsa", dpjp: "FA", masuk: [12, 9], pindah: [5, "SERUNE"], masalah: ["pk_rpk"], ket: "mandiri", status: "dirawat", pj: "u-maulida" },
  { id: "p-115", rm: "26115", nama: "Mr. X (BKO)", umur: 40, kab: "Banda Aceh", dpjp: "FA", masuk: [1, 20], masalah: ["pk_rpk"], ket: "parsial", status: "dirawat", pj: "u-rizki" },
  { id: "p-114", rm: "26114", nama: "Sakdiah", umur: 44, kab: "Bener Meriah", dpjp: "DS", masuk: [77, 11], masalah: ["waham"], ket: "mandiri", status: "dirawat", pj: "u-fadhli" },
  // Sudah keluar (masuk Riwayat Pasien, ikut rekapitulasi bulan berjalan)
  { id: "p-098", rm: "26098", nama: "Hasballah", umur: 39, kab: "Banda Aceh", dpjp: "DS", masuk: [60, 10], masalah: ["pk_rpk"], ket: "mandiri", status: "sudah_keluar", pj: "u-rizki", keluar: [0, "dropping"], ketKeluar: "Dropping oleh Dinsos, SKU sudah dikirim." },
  { id: "p-095", rm: "26095", nama: "Mariana", umur: 31, kab: "Aceh Besar", dpjp: "FA", masuk: [40, 9], masalah: ["hdr"], ket: "mandiri", status: "sudah_keluar", pj: "u-fadhli", keluar: [2, "dijemput"], ketKeluar: "Dijemput suami dan adik, kontak keluarga tercatat." },
  { id: "p-092", rm: "26092", nama: "Tengku Alamsyah", umur: 48, kab: "Pidie", dpjp: "DS", masuk: [50, 13], masalah: ["isos"], ket: "mandiri", status: "sudah_keluar", pj: "u-nurul", keluar: [4, "dipindahkan", "SERUNE"] },
  { id: "p-090", rm: "26090", nama: "Fitriani", umur: 26, kab: "Aceh Utara", dpjp: "FA", masuk: [30, 10], pindah: [25, "SERUNE"], masalah: ["halusinasi"], ket: "mandiri", status: "sudah_keluar", pj: "u-maulida", keluar: [6, "dropping"] },
  { id: "p-088", rm: "26088", nama: "Ismail", umur: 62, kab: "Bireuen", dpjp: "FA", masuk: [45, 8], masalah: ["dpd"], ket: "total", status: "sudah_keluar", pj: "u-rizki", keluar: [9, "meninggal"] },
  { id: "p-085", rm: "26085", nama: "Yusnidar", umur: 35, kab: "Lhokseumawe", dpjp: "DS", masuk: [55, 9], masalah: ["waham"], ket: "parsial", status: "sudah_keluar", pj: "u-fadhli", keluar: [14, "dijemput"] },
  { id: "p-080", rm: "26080", nama: "Ridwan", umur: 33, kab: "Aceh Tengah", dpjp: "DS", masuk: [75, 10], masalah: ["pk_rpk"], ket: "mandiri", status: "sudah_keluar", pj: "u-nurul", keluar: [25, "pulang_paksa"], ketKeluar: "Keluarga meminta pulang, sudah menandatangani surat pernyataan." },
];

export function buildSeed(): DB {
  const patients: Patient[] = SPECS.map((sp, pi) => {
    const tanggalMasuk = at(sp.masuk[0], sp.masuk[1], sp.masuk[2] ?? 0);
    return {
      id: sp.id,
      noRekamMedis: sp.rm,
      nama: sp.nama,
      umur: sp.umur,
      desa: undefined,
      kecamatan: undefined,
      kabupaten: sp.kab,
      dokter: sp.dpjp,
      jaminan: sp.jaminan ?? (pi % 5 === 4 ? "Umum" : "BPJS"),
      kelompok: sp.status === "sudah_keluar" ? undefined : (pi % 8) + 1,
      tanggalMasuk,
      pindahanDari: sp.pindah?.[1],
      tanggalPindah: sp.pindah ? dayStr(sp.pindah[0]) : undefined,
      tanggalKeluar: sp.keluar ? at(sp.keluar[0], 8, 30) : undefined,
      jenisKeluar: sp.keluar?.[1],
      tujuanPindah: sp.keluar?.[2],
      keteranganKeluar: sp.ketKeluar,
      rencanaKeluar: sp.status === "persiapan_keluar" ? (pi % 2 === 0 ? "dijemput" : "dropping") : undefined,
      masalahKeperawatan: sp.masalah,
      ketergantungan: sp.ket,
      status: sp.status,
      perawatPJId: sp.pj,
      createdBy: sp.pj,
      createdAt: tanggalMasuk,
    };
  });

  /* ---------- Laporan rawatan per shift (3 hari terakhir) ---------- */
  const nowH = new Date().getHours();
  const reports: DailyReport[] = [];

  patients.forEach((p, pi) => {
    const sp = SPECS[pi];
    const startDay = sp.pindah ? sp.pindah[0] : sp.masuk[0];
    const endDay = sp.keluar ? sp.keluar[0] : 0;
    for (let d = Math.min(startDay, 3); d >= endDay; d--) {
      SHIFTS.forEach((s, si) => {
        if (d === 0) {
          if (si === 0 && nowH < 8) return;
          if (si === 1 && !(nowH >= 15 && pi % 3 !== 0)) return;
          if (si === 2) return;
        }
        // Pada hari keluar, hanya shift pagi yang tercatat
        if (sp.keluar && d === endDay && si > 0) return;
        reports.push({
          id: `r-${p.id}-${dayStr(d)}-${s.value}`,
          patientId: p.id,
          tanggal: dayStr(d),
          shift: s.value,
          kondisi: NOTES[(pi * 3 + d + si) % NOTES.length],
          tandaVital: si === 0 || (pi + d) % 2 === 0 ? TANDA_VITAL[(pi + d + si) % TANDA_VITAL.length] : "",
          terapi: (pi + si) % 2 === 0 ? TERAPI[(pi + d + si) % TERAPI.length] : "",
          tindakLanjut: si === 0 && (pi + d) % 3 === 0 ? TINDAK_LANJUT[(pi + d) % TINDAK_LANJUT.length] : "",
          catatan: "",
          perawatId: NURSES[(pi + si + d) % NURSES.length],
          createdAt: at(d, [11, 17, 21][si], 30),
        });
      });
    }
  });

  const findReport = (pid: string, d: number, shift: string) =>
    reports.find((r) => r.patientId === pid && r.tanggal === dayStr(d) && r.shift === shift);
  const user = (id: string) => USERS.find((u) => u.id === id)!;
  const pat = (id: string) => patients.find((p) => p.id === id)!;

  /* ---------- Audit trail ---------- */
  const logs: AuditLog[] = [];

  patients.forEach((p) => {
    logs.push(
      buildLog(user(p.createdBy), {
        aksi: "tambah",
        entitas: "pasien",
        entitasId: p.id,
        patientId: p.id,
        patientNama: p.nama,
        field: "Data pasien",
        before: "—",
        after: `${p.noRekamMedis} · DPJP ${p.dokter}`,
        deskripsi: `menambahkan pasien baru: ${p.nama}`,
        waktu: p.createdAt,
      })
    );
    if (p.tanggalKeluar) {
      logs.push(
        buildLog(user(p.perawatPJId ?? p.createdBy), {
          aksi: "discharge",
          entitas: "pasien",
          entitasId: p.id,
          patientId: p.id,
          patientNama: p.nama,
          field: "Status",
          before: "Dirawat",
          after: "Sudah Keluar",
          deskripsi: `memulangkan pasien ${p.nama} (${keteranganKeluar(p).toLowerCase()})`,
          waktu: p.tanggalKeluar,
        })
      );
    }
  });

  logs.push(
    buildLog(user("u-nurul"), {
      aksi: "update",
      entitas: "pasien",
      entitasId: "p-102",
      patientId: "p-102",
      patientNama: pat("p-102").nama,
      field: "Masalah Keperawatan",
      before: "ISOS",
      after: "HDR",
      deskripsi: `memperbarui masalah keperawatan pasien ${pat("p-102").nama}`,
      waktu: at(0, 9, 30),
    }),
    buildLog(user("u-rizki"), {
      aksi: "update",
      entitas: "pasien",
      entitasId: "p-103",
      patientId: "p-103",
      patientNama: pat("p-103").nama,
      field: "Status",
      before: "Dirawat",
      after: "Persiapan Keluar",
      deskripsi: `memperbarui status pasien ${pat("p-103").nama}`,
      waktu: at(1, 10, 20),
    }),
    buildLog(user("u-maulida"), {
      aksi: "edit",
      entitas: "pasien",
      entitasId: "p-101",
      patientId: "p-101",
      patientNama: pat("p-101").nama,
      field: "DPJP",
      before: "FA",
      after: "DS",
      deskripsi: `mengubah DPJP pasien ${pat("p-101").nama}`,
      waktu: at(3, 16, 0),
    })
  );

  const editReport = (pid: string, d: number, shift: "pagi" | "siang" | "malam", uid: string, before: string, h: number, m: number) => {
    const rep = findReport(pid, d, shift);
    if (!rep) return;
    const waktu = at(d, h, m);
    rep.perawatId = uid;
    rep.updatedAt = waktu;
    logs.push(
      buildLog(user(uid), {
        aksi: "update",
        entitas: "laporan",
        entitasId: rep.id,
        patientId: pid,
        patientNama: pat(pid).nama,
        field: "Kondisi Umum & Perilaku",
        before,
        after: rep.kondisi,
        deskripsi: `memperbarui laporan shift ${shift} pasien ${pat(pid).nama}`,
        waktu,
      })
    );
  };
  editReport("p-103", 0, "pagi", "u-fadhli", "Tampak tenang.", 10, 5);
  editReport("p-106", 1, "siang", "u-nurul", "Obat diminum.", 18, 45);
  editReport("p-105", 1, "malam", "u-fadhli", "Tidur cukup.", 22, 10);

  logs.push(
    buildLog(user("u-fadhli"), {
      aksi: "update",
      entitas: "pasien",
      entitasId: "p-105",
      patientId: "p-105",
      patientNama: pat("p-105").nama,
      field: "Kelompok",
      before: "Kelompok 2",
      after: `Kelompok ${pat("p-105").kelompok}`,
      deskripsi: `mengubah kelompok pasien ${pat("p-105").nama}`,
      waktu: at(1, 14, 10),
    })
  );

  /* ---------- Catatan operan & tim dinas (kemarin dan hari ini) ---------- */
  const shiftNotes: ShiftNote[] = [];
  const TIM = [
    "Ns. Cut Maulida, S.Kep (D/P) · Ns. Fadhli Akbar, S.Kep",
    "Ns. Nurul Hidayati, S.Kep (D/S) · Ns. Teuku Rizki, S.Kep",
    "Ns. Teuku Rizki, S.Kep (D/M) · Ns. Cut Maulida, S.Kep",
  ];
  const OPERAN = [
    "SKU pasien dropping sudah dikirim ke Dinsos. Cek SEP pasien baru.",
    "Keluarga Bustami dihubungi untuk penjemputan, nomor kontak ada di buku operan.",
    "Pasien baru malam ini ditempatkan di kamar observasi. Pantau risiko lari.",
  ];
  [1, 0].forEach((d) => {
    SHIFTS.forEach((s, si) => {
      if (d === 0 && (si === 2 || (si === 1 && nowH < 15) || (si === 0 && nowH < 8))) return;
      const waktu = at(d, [8, 15, 22][si], 0);
      const n: ShiftNote = {
        id: `n-${dayStr(d)}-${s.value}`,
        tanggal: dayStr(d),
        shift: s.value,
        timDinas: TIM[si],
        catatan: OPERAN[(si + d) % OPERAN.length],
        perawatId: NURSES[si],
        createdAt: waktu,
      };
      shiftNotes.push(n);
      logs.push(
        buildLog(user(n.perawatId), {
          aksi: "tambah",
          entitas: "operan",
          entitasId: n.id,
          field: `Operan shift ${s.value} tanggal ${n.tanggal}`,
          before: "—",
          after: `${n.timDinas} | ${n.catatan}`,
          deskripsi: `mengisi catatan operan shift ${s.value} tanggal ${n.tanggal}`,
          waktu,
        })
      );
    });
  });

  logs.push(
    buildLog(user("u-admin"), {
      aksi: "edit",
      entitas: "pengguna",
      entitasId: "u-dewi",
      field: "Status Akun",
      before: "Aktif",
      after: "Nonaktif",
      deskripsi: "mengubah status akun Ns. Dewi Sartika, S.Kep",
      waktu: at(10, 9, 0),
    })
  );

  logs.sort((a, b) => b.waktu.localeCompare(a.waktu));

  const passwords: Record<string, string> = {};
  USERS.forEach((u) => (passwords[u.id] = DEMO_PASSWORD));

  return {
    users: USERS.map((u) => ({ ...u })),
    patients,
    reports,
    shiftNotes,
    auditLogs: logs,
    passwords,
  };
}
