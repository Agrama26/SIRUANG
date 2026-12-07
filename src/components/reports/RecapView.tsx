"use client";

import { useMemo, useState } from "react";
import { BedDouble, CalendarDays, ChevronLeft, ChevronRight, Download, FileSpreadsheet, LogIn, LogOut, Percent } from "lucide-react";
import type { Patient } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import {
  KETERGANTUNGAN_LABEL,
  MASALAH_LABEL,
  MASALAH_SINGKAT,
  MASALAH_URUT,
  NAMA_RUANG,
  SHIFTS,
  SHIFT_LABEL,
} from "@/lib/constants";
import { exportToExcel, exportToPDF, type Cell, type ExportSection } from "@/lib/export";
import { barisIndikator } from "@/lib/indikator";
import { cn, formatBulan, formatTanggal, isoToDateStr, todayStr } from "@/lib/utils";
import { bulanIni, dasDates, endDate, geserBulan, keteranganKeluar, rekapBulanan, startDate, tanggalDalamBulan, type BarisRekap } from "@/lib/ward";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/Button";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";

const fmtId = (n: number | null, suffix = "") => (n === null ? "—" : `${String(n).replace(".", ",")}${suffix}`);
const tgl = (d?: string) => (d ? formatTanggal(d) : "");

/** Rekapitulasi bulanan Ruang Jeumpa (mengikuti Excel Rekapitulasi Pasien), dengan ekspor ke PDF dan Excel. */
export function RecapView() {
  const { user } = useAuth();
  const { patients, reports, shiftNotes, auditLogs, users } = useData();
  const toast = useToast();
  const [ym, setYm] = useState(bulanIni());
  const [showGrid, setShowGrid] = useState(true);
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);

  const rekap = useMemo(() => rekapBulanan(patients, ym), [patients, ym]);
  const tanggal = useMemo(() => tanggalDalamBulan(ym), [ym]);

  const laporan = useMemo(() => reports.filter((r) => r.tanggal.startsWith(ym)), [reports, ym]);
  const perShift = useMemo(
    () => SHIFTS.map((s) => ({ shift: s.value, count: laporan.filter((r) => r.shift === s.value).length })),
    [laporan]
  );
  const perUser = useMemo(() => {
    const logs = auditLogs.filter((l) => isoToDateStr(l.waktu).startsWith(ym));
    return users
      .map((u) => {
        const mine = logs.filter((l) => l.userId === u.id);
        return {
          nama: u.nama,
          total: mine.length,
          tambah: mine.filter((l) => l.aksi === "tambah").length,
          edit: mine.filter((l) => l.aksi === "edit").length,
          update: mine.filter((l) => l.aksi === "update").length,
          discharge: mine.filter((l) => l.aksi === "discharge").length,
        };
      })
      .filter((u) => u.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [auditLogs, users, ym]);

  const indikator = useMemo(() => barisIndikator(rekap), [rekap]);
  const bulan = formatBulan(ym);
  const isCurrent = ym >= bulanIni();

  /* ───────── Ekspor ───────── */
  const nameOf = (id: string) => users.find((u) => u.id === id)?.nama ?? "—";
  const patientOf = (id: string) => patients.find((p) => p.id === id);

  const kolomKeluar = (r: BarisRekap): string => (r.keluar ? keteranganKeluar(r.patient).toUpperCase() : "");

  const rekapPasienExcel = (): ExportSection => {
    const head: string[] = [
      "No", "Nama Pasien", "Umur", "No RM", "Desa", "Kecamatan", "Kabupaten/Kota", "DPJP", "Jaminan", "Kelompok",
      "Tanggal Masuk RSJ", "DAS 1", "DAS 2", "DAS 3", "Pindahan dari Ruang", "Tanggal Pindah", "Tanggal Keluar", "KET",
      ...tanggal.map((_, i) => String(i + 1)),
      "JLH Hari Rawatan", "JLH Pasien Masuk", "JLH Pasien Pulang", "JLH Pasien Transfer", "Meninggal",
      ...MASALAH_URUT.map((m) => MASALAH_SINGKAT[m]),
      "Total", "Parsial", "Mandiri",
    ];
    const body: Cell[][] = rekap.rows.map((r, i) => {
      const p = r.patient;
      const das = dasDates(p);
      const e = endDate(p);
      return [
        i + 1, p.nama, p.umur, p.noRekamMedis, p.desa ?? "", p.kecamatan ?? "", p.kabupaten ?? "", p.dokter, p.jaminan ?? "", p.kelompok ?? "",
        tgl(isoToDateStr(p.tanggalMasuk)), tgl(das[0]), tgl(das[1]), tgl(das[2]), p.pindahanDari ?? "", tgl(p.tanggalPindah),
        tgl(r.keluar ? e : undefined), kolomKeluar(r),
        ...r.hari.map((h, d) => (h ? 1 : e === tanggal[d] ? kolomKeluar(r) || "" : "")),
        r.hariRawat, r.masuk ? 1 : "", r.keluar === "dropping" || r.keluar === "dijemput" || r.keluar === "pulang_paksa" ? 1 : "", r.keluar === "dipindahkan" ? 1 : "", r.keluar === "meninggal" ? 1 : "",
        ...MASALAH_URUT.map((m) => (p.masalahKeperawatan?.includes(m) ? 1 : "")),
        p.ketergantungan === "total" ? 1 : "", p.ketergantungan === "parsial" ? 1 : "", p.ketergantungan === "mandiri" ? 1 : "",
      ];
    });
    const pad = (n: number) => Array<Cell>(n).fill("");
    body.push(pad(head.length));
    body.push([...pad(17), "JLH PASIEN PERHARI", ...rekap.perHari, rekap.hariRawat, rekap.masuk, rekap.pulang, rekap.transferInternal + rekap.transferEksternal, rekap.meninggal, ...MASALAH_URUT.map((m) => rekap.masalah[m]), rekap.ketergantungan.total, rekap.ketergantungan.parsial, rekap.ketergantungan.mandiri]);
    body.push([...pad(17), "JLH HARI RAWATAN DALAM SEBULAN", rekap.hariRawat]);
    body.push([...pad(17), "DIJEMPUT", rekap.dijemput]);
    body.push([...pad(17), "DROPPING", rekap.dropping]);
    body.push([...pad(17), "PULANG PAKSA", rekap.pulangPaksa]);
    body.push([...pad(17), "TOTAL PASIEN KELUAR", rekap.keluar]);
    return { title: `Rekap ${bulan}`, head, body };
  };

  const indikatorSection = (): ExportSection => ({
    title: "Indikator Mutu",
    head: ["No", "Indikator Mutu", "Standar", "Capaian"],
    body: indikator.map((b) => [b.no, b.indikator, b.standar, b.capaian]),
  });

  const aktivitasSection = (): ExportSection => ({
    title: "Aktivitas Perawat",
    head: ["Pengguna", "Total", "Tambah", "Edit", "Update", "Discharge"],
    body: perUser.map((u) => [u.nama, u.total, u.tambah, u.edit, u.update, u.discharge]),
  });

  const run = async (kind: "pdf" | "xlsx") => {
    setBusy(kind);
    try {
      const name = `rekapitulasi-ruang-${NAMA_RUANG}-${ym}`.toLowerCase();
      if (kind === "xlsx") {
        const laporanSection: ExportSection = {
          title: "Laporan Shift",
          head: ["Tanggal", "Shift", "Pasien", "No RM", "Kelompok", "DPJP", "Kondisi Umum & Perilaku", "Tanda Vital", "Terapi / Tindakan", "Tindak Lanjut", "Catatan Tambahan", "Perawat"],
          body: [...laporan]
            .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.shift.localeCompare(b.shift))
            .map((r) => {
              const p = patientOf(r.patientId);
              return [tgl(r.tanggal), SHIFT_LABEL[r.shift], p?.nama ?? "—", p?.noRekamMedis ?? "", p?.kelompok ?? "", p?.dokter ?? "", r.kondisi, r.tandaVital, r.terapi, r.tindakLanjut, r.catatan, nameOf(r.perawatId)];
            }),
        };
        const operanSection: ExportSection = {
          title: "Operan & Tim Dinas",
          head: ["Tanggal", "Shift", "Tim Dinas", "Catatan Operan", "Diisi oleh"],
          body: shiftNotes
            .filter((n) => n.tanggal.startsWith(ym))
            .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.shift.localeCompare(b.shift))
            .map((n) => [tgl(n.tanggal), SHIFT_LABEL[n.shift], n.timDinas, n.catatan, nameOf(n.perawatId)]),
        };
        await exportToExcel(name, [rekapPasienExcel(), indikatorSection(), laporanSection, operanSection, aktivitasSection()]);
      } else {
        const ringkas: ExportSection = {
          title: "Rekapitulasi Pasien",
          head: ["No", "Nama Pasien", "Umur", "No RM", "Kel", "DPJP", "Masuk RSJ", "Pindahan", "Tgl Pindah", "Tgl Keluar", "KET", "Hari Rawat"],
          body: rekap.rows.map((r, i) => [
            i + 1, r.patient.nama, r.patient.umur, r.patient.noRekamMedis, r.patient.kelompok ?? "", r.patient.dokter, tgl(isoToDateStr(r.patient.tanggalMasuk)),
            r.patient.pindahanDari ?? "", tgl(r.patient.tanggalPindah), tgl(r.keluar ? endDate(r.patient) : undefined), r.keluar ? keteranganKeluar(r.patient) : "", r.hariRawat,
          ]),
        };
        await exportToPDF(
          name,
          "INDIKATOR MUTU INSTALASI RAWAT INAP — RUMAH SAKIT JIWA ACEH",
          `Ruang ${NAMA_RUANG} · Bulan ${bulan}`,
          [indikatorSection(), ringkas, aktivitasSection()],
          { tempatTanggal: `Banda Aceh, ${formatTanggal(todayStr())}`, jabatan: `Kepala Ruang ${NAMA_RUANG}`, nama: user?.nama ?? "" }
        );
      }
      toast.success(kind === "xlsx" ? "File Excel berhasil dibuat." : "File PDF berhasil dibuat.");
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
    }
  };

  /* ───────── Tampilan ───────── */
  const columns: Column<BarisRekap>[] = [
    { key: "nama", header: "Pasien", cell: (r) => <div className="whitespace-nowrap leading-tight"><p className="font-medium">{r.patient.nama}</p><p className="font-mono text-[11px] text-ink-muted">{r.patient.noRekamMedis}</p></div> },
    { key: "dpjp", header: "DPJP", cell: (r) => r.patient.dokter },
    { key: "masuk", header: "Masuk RSJ", cell: (r) => <span className="whitespace-nowrap">{tgl(isoToDateStr(r.patient.tanggalMasuk))}</span>, className: "hidden lg:table-cell" },
    { key: "pindah", header: "Pindahan", cell: (r) => (r.patient.pindahanDari ? <span className="whitespace-nowrap">{r.patient.pindahanDari}{r.patient.tanggalPindah ? ` · ${tgl(r.patient.tanggalPindah)}` : ""}</span> : <span className="text-ink-muted">—</span>), className: "hidden lg:table-cell" },
    { key: "keluar", header: "Keluar", cell: (r) => (r.keluar ? <span className="whitespace-nowrap">{tgl(endDate(r.patient))} · {keteranganKeluar(r.patient)}</span> : <span className="text-ink-muted">—</span>) },
    { key: "hari", header: "Hari rawat", cell: (r) => <span className="font-semibold">{r.hariRawat}</span>, className: "text-right" },
  ];

  const maxShift = Math.max(1, ...perShift.map((s) => s.count));
  const bor = rekap.indikator.bor;

  return (
    <>
      <PageHeader
        title="Rekapitulasi & Indikator Mutu"
        description={`Rekapitulasi pasien Ruang ${NAMA_RUANG} · ${bulan}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => run("xlsx")} loading={busy === "xlsx"} disabled={busy !== null}>
              <FileSpreadsheet className="h-4 w-4" aria-hidden /> Excel
            </Button>
            <Button onClick={() => run("pdf")} loading={busy === "pdf"} disabled={busy !== null}>
              <Download className="h-4 w-4" aria-hidden /> PDF
            </Button>
          </>
        }
      />

      <div className="card mb-4 flex items-center justify-between gap-2 p-2">
        <button type="button" className="icon-btn" aria-label="Bulan sebelumnya" onClick={() => setYm((v) => geserBulan(v, -1))}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-semibold capitalize">
            <CalendarDays className="h-4 w-4 text-ink-muted" aria-hidden /> {bulan}
          </p>
          {!isCurrent && (
            <button type="button" onClick={() => setYm(bulanIni())} className="text-xs font-medium text-brand-dark hover:underline">
              Kembali ke bulan ini
            </button>
          )}
        </div>
        <button type="button" className="icon-btn disabled:opacity-30" aria-label="Bulan berikutnya" disabled={isCurrent} onClick={() => setYm((v) => geserBulan(v, 1))}>
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Ringkasan bulan">
        <StatCard icon={LogIn} label="Pasien masuk" value={rekap.masuk} tone="blue" />
        <StatCard icon={LogOut} label="Pasien keluar" value={rekap.keluar} tone="slate" hint={`Pulang ${rekap.pulang} · Transfer ${rekap.transferInternal + rekap.transferEksternal} · Meninggal ${rekap.meninggal}`} />
        <StatCard icon={BedDouble} label="Hari rawatan" value={rekap.hariRawat} hint={`${rekap.rows.length} pasien tercatat`} />
        <StatCard icon={Percent} label="BOR" value={bor === null ? "—" : `${fmtId(bor)}%`} tone="amber" hint="Standar 65 - 85%" />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Indikator ruangan</h2>
          <dl className="mt-3 divide-y divide-line text-sm">
            {[
              ["Kapasitas tempat tidur", "30", ""],
              ["BOR", fmtId(rekap.indikator.bor, " %"), "Standar 65 - 85%"],
              ["LOS", fmtId(rekap.indikator.los), "Standar 42"],
              ["TOI", fmtId(rekap.indikator.toi), "Standar 1-3"],
              ["BTO", fmtId(rekap.indikator.bto), "Standar 40-50"],
              ["Pulang dijemput", String(rekap.dijemput), ""],
              ["Pulang dropping", String(rekap.dropping), ""],
              ["Pulang paksa", String(rekap.pulangPaksa), "Standar ≤ 5%"],
              ["Transfer internal / eksternal", `${rekap.transferInternal} / ${rekap.transferEksternal}`, ""],
              ["Meninggal", String(rekap.meninggal), ""],
              ["NDR", fmtId(rekap.indikator.ndr, " %"), "Standar ≤ 0,24%"],
            ].map(([k, v, s]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-ink-muted">
                  {k}
                  {s && <span className="ml-1 text-[11px]">({s})</span>}
                </dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[11px] leading-snug text-ink-muted">
            Dihitung dari {rekap.hariTersedia} hari. LOS = hari rawatan ÷ pasien keluar. Indikator mutu lain (kepatuhan, insiden keselamatan pasien/IKP, audit dokumen) diisi manual pada hasil ekspor.
          </p>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Masalah keperawatan</h2>
          <ul className="mt-3 space-y-3">
            {MASALAH_URUT.map((m) => (
              <li key={m}>
                <div className="flex items-center justify-between text-sm">
                  <span>{MASALAH_LABEL[m]}</span>
                  <span className="font-semibold">{rekap.masalah[m]}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(rekap.masalah[m] / Math.max(1, rekap.rows.length)) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Tingkat ketergantungan</h2>
          <ul className="mt-3 space-y-3">
            {(Object.keys(KETERGANTUNGAN_LABEL) as (keyof typeof KETERGANTUNGAN_LABEL)[]).map((k) => (
              <li key={k}>
                <div className="flex items-center justify-between text-sm">
                  <span>{KETERGANTUNGAN_LABEL[k]}</span>
                  <span className="font-semibold">{rekap.ketergantungan[k]}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(rekap.ketergantungan[k] / Math.max(1, rekap.rows.length)) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <h2 className="mt-6 text-base font-semibold">Laporan shift terisi</h2>
          <ul className="mt-3 space-y-3">
            {perShift.map((s) => (
              <li key={s.shift}>
                <div className="flex items-center justify-between text-sm">
                  <span>{SHIFT_LABEL[s.shift]}</span>
                  <span className="font-semibold">{s.count}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(s.count / maxShift) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-4" aria-label="Rekapitulasi pasien">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">
            Rekapitulasi pasien <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium">{rekap.rows.length}</span>
          </h2>
          <button
            type="button"
            aria-pressed={showGrid}
            onClick={() => setShowGrid((v) => !v)}
            className={cn(
              "hidden min-h-[36px] rounded-full border px-3.5 text-sm font-medium transition-colors md:inline-flex md:items-center",
              showGrid ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
            )}
          >
            Matriks harian
          </button>
        </div>

        {rekap.rows.length === 0 ? (
          <p className="card px-4 py-10 text-center text-sm text-ink-muted">Tidak ada pasien tercatat pada bulan ini.</p>
        ) : showGrid ? (
          <>
          <div className="md:hidden">
            <ResponsiveList compact rows={rekap.rows} columns={columns} rowKey={(r) => r.patient.id} mobileCard={(r) => <RekapCard r={r} />} />
          </div>
          <div className="card hidden max-h-[calc(100vh-9rem)] overflow-auto md:block">
            <table className="w-max min-w-full text-left text-xs">
              <thead className="sticky top-0 z-20 bg-slate-50 uppercase tracking-wide text-ink-muted">
                <tr>
                  <th scope="col" className="sticky left-0 z-30 bg-slate-50 px-3 py-2 font-medium">Pasien</th>
                  {tanggal.map((d, i) => (
                    <th key={d} scope="col" className={cn("px-1 py-2 text-center font-medium", d === todayStr() && "text-brand-dark")}>
                      {i + 1}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 text-right font-medium">Hari</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rekap.rows.map((r) => (
                  <tr key={r.patient.id}>
                    <td className="sticky left-0 z-10 whitespace-nowrap bg-surface px-3 py-1.5 font-medium">{r.patient.nama}</td>
                    {r.hari.map((h, i) => {
                      const keluarHariIni = endDate(r.patient) === tanggal[i];
                      return (
                        <td key={i} className="px-0.5 py-1.5 text-center">
                          {h ? (
                            <span className="inline-block h-4 w-4 rounded bg-brand/80" aria-label="dirawat" />
                          ) : keluarHariIni ? (
                            <span className="inline-block h-4 w-4 rounded bg-amber-300" title={keteranganKeluar(r.patient)} aria-label={keteranganKeluar(r.patient)} />
                          ) : null}
                        </td>
                      );
                    })}
                    <td className="px-3 py-1.5 text-right font-semibold">{r.hariRawat}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-line bg-slate-50 font-semibold">
                <tr>
                  <td className="sticky left-0 z-10 bg-slate-50 px-3 py-2">Jumlah pasien per hari</td>
                  {rekap.perHari.map((n, i) => (
                    <td key={i} className="px-0.5 py-2 text-center">{n || ""}</td>
                  ))}
                  <td className="px-3 py-2 text-right">{rekap.hariRawat}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          </>
        ) : (
          <ResponsiveList
            compact
            rows={rekap.rows}
            columns={columns}
            rowKey={(r) => r.patient.id}
            mobileCard={(r) => <RekapCard r={r} />}
          />
        )}
      </section>

      <section className="card mt-4 p-4 sm:p-5">
        <h2 className="text-base font-semibold">Aktivitas perawat</h2>
        {perUser.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-muted">Tidak ada aktivitas pada bulan ini.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {perUser.map((u) => (
              <li key={u.nama} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{u.nama}</p>
                  <p className="text-xs text-ink-muted">
                    Tambah {u.tambah} · Edit {u.edit} · Update {u.update} · Discharge {u.discharge}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-sm font-semibold text-brand-dark">{u.total}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function RekapCard({ r }: { r: BarisRekap }) {
  const p: Patient = r.patient;
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-semibold">{p.nama}</p>
        <p className="truncate text-xs text-ink-muted">
          {p.noRekamMedis} · DPJP {p.dokter}
          {p.pindahanDari ? ` · dari ${p.pindahanDari}` : ""}
        </p>
        <p className="truncate text-xs text-ink-muted">
          {r.keluar ? `${keteranganKeluar(p)} · ${tgl(endDate(p))}` : `Masuk ruangan ${tgl(startDate(p))}`}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-lg font-semibold leading-none">{r.hariRawat}</p>
        <p className="text-[11px] text-ink-muted">hari rawat</p>
      </div>
    </div>
  );
}
