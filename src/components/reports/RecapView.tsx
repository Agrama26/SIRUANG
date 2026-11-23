"use client";

import { useMemo, useState } from "react";
import { BedDouble, ClipboardList, Download, FileSpreadsheet, FileText, LogIn, LogOut } from "lucide-react";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { SHIFTS, SHIFT_LABEL, STATUS_LABEL } from "@/lib/constants";
import { exportToExcel, exportToPDF, type ExportSection } from "@/lib/export";
import { addDaysStr, cn, formatTanggal, formatTanggalWaktu, isoToDateStr, todayStr } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/FormField";
import { StatusBadge } from "@/components/ui/Badge";

const PRESETS = [
  { label: "Hari ini", days: 0 },
  { label: "7 hari", days: 6 },
  { label: "30 hari", days: 29 },
];

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;

/** Rekapitulasi untuk kepala ruangan, dengan ekspor ke PDF dan Excel. */
export function RecapView() {
  const { patients, reports, auditLogs, users } = useData();
  const toast = useToast();
  const [from, setFrom] = useState(addDaysStr(todayStr(), -6));
  const [to, setTo] = useState(todayStr());
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);

  const valid = from !== "" && to !== "" && from <= to;

  const recap = useMemo(() => {
    const masuk = patients.filter((p) => inRange(isoToDateStr(p.tanggalMasuk), from, to));
    const keluar = patients.filter((p) => p.tanggalKeluar && inRange(isoToDateStr(p.tanggalKeluar), from, to));
    const dirawat = patients.filter((p) => p.status !== "sudah_keluar").length;
    const laporan = reports.filter((r) => inRange(r.tanggal, from, to));
    const perShift = SHIFTS.map((s) => ({ shift: s.value, label: s.label, count: laporan.filter((r) => r.shift === s.value).length }));
    const logs = auditLogs.filter((l) => inRange(isoToDateStr(l.waktu), from, to));
    const perUser = users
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
    return { masuk, keluar, dirawat, laporan, perShift, perUser };
  }, [patients, reports, auditLogs, users, from, to]);

  const periode = `${formatTanggal(from)} – ${formatTanggal(to)}`;

  const buildSections = (): ExportSection[] => {
    const nameOf = (id: string) => users.find((u) => u.id === id)?.nama ?? "—";
    return [
      {
        title: "Ringkasan",
        head: ["Keterangan", "Jumlah"],
        body: [
          ["Pasien masuk", recap.masuk.length],
          ["Pasien keluar", recap.keluar.length],
          ["Pasien sedang dirawat (saat ini)", recap.dirawat],
          ...recap.perShift.map((s): (string | number)[] => [`Laporan ${SHIFT_LABEL[s.shift].toLowerCase()}`, s.count]),
        ],
      },
      {
        title: "Pasien Masuk",
        head: ["No. RM", "Nama", "Diagnosis", "Kamar", "Tanggal Masuk"],
        body: recap.masuk.map((p) => [p.noRekamMedis, p.nama, p.diagnosis, p.kamar, formatTanggal(p.tanggalMasuk)]),
      },
      {
        title: "Pasien Keluar",
        head: ["No. RM", "Nama", "Diagnosis", "Tanggal Masuk", "Tanggal Keluar"],
        body: recap.keluar.map((p) => [
          p.noRekamMedis,
          p.nama,
          p.diagnosis,
          formatTanggal(p.tanggalMasuk),
          p.tanggalKeluar ? formatTanggal(p.tanggalKeluar) : "—",
        ]),
      },
      {
        title: "Laporan per Shift",
        head: ["Tanggal", "Shift", "Pasien", "Kondisi", "Perkembangan", "Perawat"],
        body: [...recap.laporan]
          .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.shift.localeCompare(b.shift))
          .map((r) => [
            formatTanggal(r.tanggal),
            SHIFT_LABEL[r.shift],
            patients.find((p) => p.id === r.patientId)?.nama ?? "—",
            r.kondisi,
            r.perkembangan,
            nameOf(r.perawatId),
          ]),
      },
      {
        title: "Aktivitas Perawat",
        head: ["Pengguna", "Total", "Tambah", "Edit", "Update", "Discharge"],
        body: recap.perUser.map((u) => [u.nama, u.total, u.tambah, u.edit, u.update, u.discharge]),
      },
    ];
  };

  const run = async (kind: "pdf" | "xlsx") => {
    setBusy(kind);
    try {
      const name = `rekap-siruang-${from}_${to}`;
      if (kind === "xlsx") await exportToExcel(name, buildSections());
      else await exportToPDF(name, "Rekapitulasi Ruangan", `Periode ${periode}`, buildSections());
      toast.success(kind === "xlsx" ? "File Excel berhasil dibuat." : "File PDF berhasil dibuat.");
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const maxShift = Math.max(1, ...recap.perShift.map((s) => s.count));

  return (
    <>
      <PageHeader
        title="Laporan dan Rekapitulasi"
        description={`Periode ${valid ? periode : "belum valid"}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => run("xlsx")} loading={busy === "xlsx"} disabled={!valid || busy !== null}>
              <FileSpreadsheet className="h-4 w-4" aria-hidden /> Excel
            </Button>
            <Button onClick={() => run("pdf")} loading={busy === "pdf"} disabled={!valid || busy !== null}>
              <Download className="h-4 w-4" aria-hidden /> PDF
            </Button>
          </>
        }
      />

      <div className="card mb-4 grid gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-[auto_1fr_1fr]">
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-1">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setTo(todayStr());
                setFrom(addDaysStr(todayStr(), -p.days));
              }}
              className="min-h-[44px] rounded-full border border-line px-4 text-sm font-medium text-ink-muted hover:border-brand hover:bg-brand-soft hover:text-brand-dark"
            >
              {p.label}
            </button>
          ))}
        </div>
        <Field label="Dari tanggal" error={from > to && to ? "Tanggal awal melewati tanggal akhir" : undefined}>
          <Input type="date" value={from} max={todayStr()} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Sampai tanggal">
          <Input type="date" value={to} max={todayStr()} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>

      {!valid ? (
        <p className="card px-4 py-10 text-center text-sm text-ink-muted">Pilih rentang tanggal yang valid untuk melihat rekapitulasi.</p>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Ringkasan periode">
            <StatCard icon={LogIn} label="Pasien masuk" value={recap.masuk.length} tone="blue" />
            <StatCard icon={LogOut} label="Pasien keluar" value={recap.keluar.length} tone="slate" />
            <StatCard icon={BedDouble} label="Sedang dirawat" value={recap.dirawat} hint="Kondisi saat ini" />
            <StatCard icon={ClipboardList} label="Total laporan" value={recap.laporan.length} tone="amber" />
          </section>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="card p-4 sm:p-5">
              <h2 className="text-base font-semibold">Laporan per shift</h2>
              <ul className="mt-4 space-y-4">
                {recap.perShift.map((s) => (
                  <li key={s.shift}>
                    <div className="flex items-center justify-between text-sm">
                      <span>{SHIFT_LABEL[s.shift]}</span>
                      <span className="font-semibold">{s.count}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(s.count / maxShift) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-4 sm:p-5">
              <h2 className="text-base font-semibold">Aktivitas perawat</h2>
              {recap.perUser.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-muted">Tidak ada aktivitas pada periode ini.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {recap.perUser.map((u) => (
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
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <PatientMini title="Pasien masuk" icon={LogIn} items={recap.masuk.map((p) => ({ id: p.id, nama: p.nama, sub: formatTanggalWaktu(p.tanggalMasuk), status: p.status }))} />
            <PatientMini title="Pasien keluar" icon={LogOut} items={recap.keluar.map((p) => ({ id: p.id, nama: p.nama, sub: p.tanggalKeluar ? formatTanggalWaktu(p.tanggalKeluar) : "—", status: p.status }))} />
          </div>
        </>
      )}
    </>
  );
}

function PatientMini({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: typeof FileText;
  items: { id: string; nama: string; sub: string; status: keyof typeof STATUS_LABEL }[];
}) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Icon className="h-4 w-4 text-ink-muted" aria-hidden /> {title}
        <span className={cn("rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium")}>{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">Tidak ada data pada periode ini.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{i.nama}</p>
                <p className="text-xs text-ink-muted">{i.sub}</p>
              </div>
              <StatusBadge status={i.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
