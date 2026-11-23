import type { AuditLog, DailyReport, Patient, PatientStatus, User } from "@/types";
import type { DB } from "@/types/db";
import { DEMO_PASSWORD, SHIFTS } from "@/lib/constants";
import { buildLog } from "@/lib/audit";
import { toDateStr } from "@/lib/utils";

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

const D1 = "dr. Syarifah Aini, Sp.KJ";
const D2 = "dr. Hendra Gunawan, Sp.KJ";
const D3 = "dr. Aulia Rahman, Sp.KJ";

type When = [days: number, h: number, m?: number];

const POOL = {
  kondisi: [
    "Tenang, kooperatif, kontak mata baik",
    "Gelisah ringan, sesekali mondar-mandir",
    "Tampak murung, bicara pelan",
    "Tidur cukup, afek stabil",
    "Waspada, mudah curiga namun dapat diarahkan",
    "Kooperatif, mau mengikuti aktivitas ruangan",
  ],
  tindakan: [
    "Observasi tanda vital dan perilaku; pemberian obat oral sesuai instruksi dokter",
    "Terapi aktivitas kelompok dan edukasi kepatuhan minum obat",
    "Komunikasi terapeutik dan pemantauan pola tidur",
    "Pemberian obat sesuai jadwal, pantau efek samping",
    "Observasi ketat risiko perilaku kekerasan dan pemenuhan kebutuhan dasar",
  ],
  perkembangan: [
    "Kondisi membaik dibanding shift sebelumnya",
    "Kondisi stabil, belum ada perubahan bermakna",
    "Mulai mau berinteraksi dengan pasien lain",
    "Kecemasan menurun, pola tidur membaik",
    "Masih perlu pemantauan, respons obat belum optimal",
  ],
};

const KELUHAN: Record<string, string[]> = {
  "p-101": ["Mendengar bisikan yang menyuruhnya melakukan sesuatu", "Merasa ada yang mengawasi", "Sulit tidur dan mudah curiga"],
  "p-102": ["Merasa sedih dan tidak berharga", "Nafsu makan menurun", "Sulit memulai tidur"],
  "p-103": ["Banyak bicara dan sulit diam", "Tidur hanya sekitar 3 jam", "Mudah tersinggung"],
  "p-104": ["Bicara tidak nyambung dan tertawa sendiri", "Mengeluh gelisah", "Mendengar suara-suara"],
  "p-105": ["Nyeri otot dan menggigil", "Craving dan sulit tidur", "Mual dan tidak nafsu makan"],
  "p-106": ["Cemas berlebihan dan jantung berdebar", "Sulit berkonsentrasi", "Mudah lelah dan tegang"],
  "p-107": ["Disorientasi waktu dan tempat", "Gelisah menjelang malam", "Sering lupa baru selesai makan"],
  "p-108": ["Bicara kacau dan mudah marah", "Melihat bayangan yang tidak nyata", "Menolak makan"],
  "p-109": ["Murung dan menarik diri", "Tidak bersemangat beraktivitas", "Merasa bersalah berlebihan"],
  "p-098": ["Bicara tidak terarah", "Tertawa sendiri", "Menyendiri"],
  "p-095": ["Sedih berkepanjangan", "Energi menurun", "Sulit tidur"],
  "p-092": ["Murung dan menangis", "Nafsu makan menurun", "Merasa tidak berguna"],
};

export function buildSeed(): DB {
  const admit: Record<string, { d: number; h: number }> = {};
  const leave: Record<string, number> = {};

  const mk = (
    id: string,
    rm: string,
    nama: string,
    jk: "L" | "P",
    umur: number,
    masuk: When,
    diagnosis: string,
    dokter: string,
    kamar: string,
    status: PatientStatus,
    pj: string,
    keluar?: When
  ): Patient => {
    admit[id] = { d: masuk[0], h: masuk[1] };
    if (keluar) leave[id] = keluar[0];
    const tanggalMasuk = at(masuk[0], masuk[1], masuk[2] ?? 0);
    return {
      id,
      noRekamMedis: rm,
      nama,
      jenisKelamin: jk,
      umur,
      tanggalMasuk,
      tanggalKeluar: keluar ? at(keluar[0], keluar[1], keluar[2] ?? 0) : undefined,
      diagnosis,
      dokter,
      kamar,
      status,
      perawatPJId: pj,
      createdBy: pj,
      createdAt: tanggalMasuk,
    };
  };

  const patients: Patient[] = [
    mk("p-101", "RM-2026-0101", "Muhammad Iqbal", "L", 34, [6, 9, 20], "Skizofrenia paranoid", D1, "Melati 01-A", "dirawat", "u-maulida"),
    mk("p-102", "RM-2026-0102", "Nurhayati", "P", 41, [4, 10, 5], "Gangguan depresi berat", D2, "Melati 02-B", "dirawat", "u-nurul"),
    mk("p-103", "RM-2026-0103", "Teuku Faisal", "L", 27, [9, 8, 45], "Gangguan bipolar episode manik", D3, "Melati 03-A", "persiapan_keluar", "u-rizki"),
    mk("p-104", "RM-2026-0104", "Cut Rahmah", "P", 52, [12, 11, 0], "Gangguan skizoafektif", D1, "Melati 04-A", "dirawat", "u-maulida"),
    mk("p-105", "RM-2026-0105", "Zulkifli", "L", 45, [3, 14, 30], "Gangguan penggunaan zat (opioid)", D2, "Melati 05-B", "dirawat", "u-fadhli"),
    mk("p-106", "RM-2026-0106", "Rini Marlina", "P", 23, [2, 13, 10], "Gangguan kecemasan menyeluruh", D3, "Melati 06-A", "dirawat", "u-nurul"),
    mk("p-107", "RM-2026-0107", "Bustami", "L", 58, [14, 9, 0], "Demensia dengan gangguan perilaku", D1, "Melati 07-B", "persiapan_keluar", "u-rizki"),
    mk("p-108", "RM-2026-0108", "Salsabila Putri", "P", 19, [0, 7, 15], "Gangguan psikotik akut", D2, "Melati 08-A", "dirawat", "u-maulida"),
    mk("p-109", "RM-2026-0109", "Azhari", "L", 36, [5, 15, 40], "Gangguan depresi berat", D3, "Melati 09-B", "dirawat", "u-rizki"),
    // Sudah keluar (masuk riwayat pasien)
    mk("p-098", "RM-2026-0098", "Hasballah", "L", 39, [18, 10, 0], "Skizofrenia hebefrenik", D1, "Melati 10-A", "sudah_keluar", "u-rizki", [0, 8, 40]),
    mk("p-095", "RM-2026-0095", "Mariana", "P", 31, [25, 9, 30], "Gangguan bipolar episode depresi", D3, "Melati 11-B", "sudah_keluar", "u-fadhli", [5, 10, 15]),
    mk("p-092", "RM-2026-0092", "Tengku Alamsyah", "L", 48, [30, 13, 0], "Gangguan depresi berat", D2, "Melati 12-A", "sudah_keluar", "u-nurul", [12, 11, 30]),
  ];

  /* ---------- Laporan harian per shift ---------- */
  const nowH = new Date().getHours();
  const reports: DailyReport[] = [];

  patients.forEach((p, pi) => {
    const endDay = p.status === "sudah_keluar" ? leave[p.id] + 1 : 0;
    const startDay = Math.min(admit[p.id].d, endDay + 3);
    for (let d = startDay; d >= endDay; d--) {
      SHIFTS.forEach((s, si) => {
        const startH = [7, 14, 21][si];
        if (d === admit[p.id].d && startH < admit[p.id].h) return;
        if (d === 0) {
          if (si === 0 && nowH < 8) return;
          if (si === 1 && !(nowH >= 15 && pi < 5)) return;
          if (si === 2) return;
        }
        const keluhan = KELUHAN[p.id] ?? KELUHAN["p-101"];
        const catatan =
          si === 2
            ? "Pasien tidur ± 6 jam, tidak ada insiden selama shift."
            : pi % 4 === 0 && si === 0
              ? "Keluarga berkunjung, pasien tampak lebih tenang."
              : undefined;
        reports.push({
          id: `r-${p.id}-${dayStr(d)}-${s.value}`,
          patientId: p.id,
          tanggal: dayStr(d),
          shift: s.value,
          kondisi: POOL.kondisi[(pi * 3 + d + si) % POOL.kondisi.length],
          keluhan: keluhan[(d + si) % keluhan.length],
          tindakan: POOL.tindakan[(pi + d * 2 + si) % POOL.tindakan.length],
          perkembangan: POOL.perkembangan[(pi + d + si * 2) % POOL.perkembangan.length],
          catatan,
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

  // Penerimaan & pemulangan pasien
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
        after: `${p.diagnosis} · ${p.kamar}`,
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
          deskripsi: `memulangkan pasien ${p.nama}`,
          waktu: p.tanggalKeluar,
        })
      );
    }
  });

  // Diagnosis diperbarui (hari ini)
  logs.push(
    buildLog(user("u-nurul"), {
      aksi: "update",
      entitas: "pasien",
      entitasId: "p-102",
      patientId: "p-102",
      patientNama: pat("p-102").nama,
      field: "Diagnosis",
      before: "Gangguan depresi",
      after: pat("p-102").diagnosis,
      deskripsi: `memperbarui diagnosis pasien ${pat("p-102").nama}`,
      waktu: at(0, 9, 30),
    })
  );

  // Status diubah ke persiapan keluar (kemarin)
  logs.push(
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
    })
  );

  // Perubahan data administratif
  logs.push(
    buildLog(user("u-maulida"), {
      aksi: "edit",
      entitas: "pasien",
      entitasId: "p-104",
      patientId: "p-104",
      patientNama: pat("p-104").nama,
      field: "Kamar / Tempat Tidur",
      before: "Melati 03-B",
      after: "Melati 04-A",
      deskripsi: `mengubah kamar / tempat tidur pasien ${pat("p-104").nama}`,
      waktu: at(2, 14, 5),
    }),
    buildLog(user("u-maulida"), {
      aksi: "edit",
      entitas: "pasien",
      entitasId: "p-101",
      patientId: "p-101",
      patientNama: pat("p-101").nama,
      field: "Dokter Penanggung Jawab",
      before: D2,
      after: D1,
      deskripsi: `mengubah dokter penanggung jawab pasien ${pat("p-101").nama}`,
      waktu: at(3, 16, 0)
    })
  );

  // Perubahan laporan (laporan ikut diberi penanda updatedAt dan penulis yang sesuai)
  const editReport = (
    pid: string,
    d: number,
    shift: "pagi" | "siang" | "malam",
    uid: string,
    field: "kondisi" | "perkembangan",
    before: string,
    h: number,
    m: number
  ) => {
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
        field: field === "kondisi" ? "Kondisi" : "Perkembangan",
        before,
        after: rep[field],
        deskripsi: `memperbarui laporan shift ${shift} pasien ${pat(pid).nama}`,
        waktu,
      })
    );
  };
  editReport("p-103", 0, "pagi", "u-fadhli", "kondisi", "Gelisah ringan", 10, 5);
  editReport("p-106", 1, "siang", "u-nurul", "perkembangan", "Kondisi stabil", 18, 45);
  editReport("p-105", 1, "malam", "u-fadhli", "perkembangan", "Belum ada perubahan", 22, 10);

  // Pengelolaan akun oleh kepala ruangan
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
    auditLogs: logs,
    passwords,
  };
}
