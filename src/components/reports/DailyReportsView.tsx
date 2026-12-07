"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ClipboardList, Plus, Search, SearchX } from "lucide-react";
import type { DailyReport, Patient, Shift } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { canWriteReport } from "@/lib/permissions";
import { SHIFTS, SHIFT_LABEL } from "@/lib/constants";
import { addDaysStr, cn, formatTanggalPanjang, getShiftContext, todayStr } from "@/lib/utils";
import { endDate, keteranganKeluar, ringkasanHarian, ringkasanShift, onRoster, startDate } from "@/lib/ward";
import { ringkasLaporan } from "@/lib/report-text";
import { KELOMPOK, kelompokLabel } from "@/lib/constants";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ReportForm } from "./ReportForm";
import { ShiftNotePanel } from "./ShiftNotePanel";
import { SHIFT_ICON } from "./ReportTimeline";

interface FormState {
  patient: Patient;
  shift: Shift;
  report?: DailyReport;
}

const SHIFT_ORDER: Shift[] = ["pagi", "siang", "malam"];
type GroupBy = "dpjp" | "kelompok";

/** Laporan Rawatan harian: satu baris per pasien dengan catatan shift pagi, siang, dan malam (seperti buku Laporan Rawatan). */
export function DailyReportsView() {
  const { user } = useAuth();
  const { patients, reports, users } = useData();

  const initial = useMemo(() => getShiftContext(), []);
  const [date, setDate] = useState(initial.date);
  const [q, setQ] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupBy>("dpjp");
  const [kelompok, setKelompok] = useState("");
  const [form, setForm] = useState<FormState | null>(null);

  const today = todayStr();

  const roster = useMemo(
    () =>
      patients
        .filter((p) => onRoster(p, date))
        .sort(
          (a, b) =>
            (groupBy === "kelompok" ? (a.kelompok ?? 99) - (b.kelompok ?? 99) : a.dokter.localeCompare(b.dokter, "id")) ||
            a.nama.localeCompare(b.nama, "id")
        ),
    [patients, date, groupBy]
  );

  const reportOf = (pid: string, d: string, s: Shift) => reports.find((r) => r.patientId === pid && r.tanggal === d && r.shift === s);

  const ringkasan = useMemo(() => ringkasanHarian(patients, date), [patients, date]);
  const sensusShift = useMemo(() => ringkasanShift(patients, date), [patients, date]);

  const progress = useMemo(
    () =>
      SHIFT_ORDER.map((s) => ({
        shift: s,
        done: roster.filter((p) => reports.some((r) => r.patientId === p.id && r.tanggal === date && r.shift === s)).length,
      })),
    [roster, reports, date]
  );

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return roster
      .filter((p) => !onlyMine || p.perawatPJId === user?.id)
      .filter((p) => !kelompok || String(p.kelompok ?? 0) === kelompok)
      .filter(
        (p) =>
          !term ||
          p.nama.toLowerCase().includes(term) ||
          p.noRekamMedis.toLowerCase().includes(term) ||
          p.dokter.toLowerCase().includes(term)
      );
  }, [roster, onlyMine, q, kelompok, user?.id]);

  /** Pasien dipecah per grup (DPJP atau Kelompok) agar perawat mudah mengisi laporan per kelompok. */
  const groups = useMemo(() => {
    const m = new Map<string, Patient[]>();
    for (const p of rows) {
      const key = groupBy === "kelompok" ? kelompokLabel(p.kelompok) : `DPJP ${p.dokter}`;
      m.set(key, [...(m.get(key) ?? []), p]);
    }
    return Array.from(m.entries());
  }, [rows, groupBy]);

  if (!user) return null;
  const nameOf = (id: string) => users.find((u) => u.id === id)?.nama ?? "—";
  const isNurse = user.role === "perawat";
  const currentShift = date === initial.date ? initial.shift : null;

  /** Catatan shift sebelumnya (pagi ← malam kemarin), untuk tombol "Salin". */
  const previousOf = (p: Patient, s: Shift) => {
    const idx = SHIFT_ORDER.indexOf(s);
    const [pd, ps] = idx === 0 ? [addDaysStr(date, -1), "malam" as Shift] : [date, SHIFT_ORDER[idx - 1]];
    const rep = reportOf(p.id, pd, ps);
    return rep
      ? {
          label: `shift ${ps}${idx === 0 ? " kemarin" : ""}`,
          kondisi: rep.kondisi,
          tandaVital: rep.tandaVital,
          terapi: rep.terapi,
          tindakLanjut: rep.tindakLanjut,
        }
      : undefined;
  };

  const open = (p: Patient, shift: Shift, report?: DailyReport) => setForm({ patient: p, shift, report });

  /** Satu sel catatan shift. */
  const Cell = ({ p, s }: { p: Patient; s: Shift }) => {
    const rep = reportOf(p.id, date, s);
    const can = canWriteReport(user, p, date, rep);
    if (rep) {
      const body = (
        <>
          <span className="line-clamp-4 block whitespace-pre-line text-left text-xs leading-snug" title={ringkasLaporan(rep)}>
            {rep.kondisi || rep.catatan}
          </span>
          {(rep.tandaVital || rep.terapi || rep.tindakLanjut) && (
            <span className="mt-0.5 flex flex-wrap gap-1 text-[10px] font-medium text-ink-muted">
              {rep.tandaVital && <span className="rounded bg-slate-100 px-1">TV</span>}
              {rep.terapi && <span className="rounded bg-slate-100 px-1">Terapi</span>}
              {rep.tindakLanjut && <span className="rounded bg-amber-50 px-1 text-amber-700">Tindak lanjut</span>}
            </span>
          )}
          <span className="mt-1 block truncate text-left text-[11px] text-ink-muted">{nameOf(rep.perawatId)}</span>
        </>
      );
      return can ? (
        <button
          type="button"
          onClick={() => open(p, s, rep)}
          title="Ubah laporan"
          aria-label={`Ubah laporan ${SHIFT_LABEL[s].toLowerCase()} ${p.nama}`}
          className="block w-full rounded-md p-1.5 text-left transition-colors hover:bg-brand-soft/60"
        >
          {body}
        </button>
      ) : (
        <div className="p-1.5">{body}</div>
      );
    }
    if (can) {
      return (
        <button
          type="button"
          onClick={() => open(p, s)}
          aria-label={`Isi laporan ${SHIFT_LABEL[s].toLowerCase()} ${p.nama}`}
          className="flex min-h-[40px] w-full items-center justify-center gap-1 rounded-md border border-dashed border-line text-xs text-ink-muted transition-colors hover:border-brand hover:bg-brand-soft/60 hover:text-brand-dark"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Isi
        </button>
      );
    }
    return <span className="block p-1.5 text-xs text-ink-muted">—</span>;
  };

  const PatientBadges = ({ p }: { p: Patient }) => (
    <>
      {endDate(p) === date && <Badge tone="amber">{keteranganKeluar(p)}</Badge>}
      {startDate(p) === date && p.pindahanDari && <Badge tone="blue">Pindahan dari {p.pindahanDari}</Badge>}
    </>
  );

  const rowTone = (p: Patient) => (endDate(p) === date ? "bg-amber-50/50" : startDate(p) === date ? "bg-sky-50/50" : "");

  const summary: { label: string; value: number; tone?: string }[] = [
    { label: "Pasien awal", value: ringkasan.awal },
    { label: "Pindahan", value: ringkasan.pindahan },
    { label: "Dipindahkan", value: ringkasan.dipindahkan },
    { label: "Keluar (dropping)", value: ringkasan.dropping },
    { label: "Keluar (dijemput)", value: ringkasan.dijemput },
    { label: "Pulang paksa", value: ringkasan.pulangPaksa },
    { label: "Meninggal", value: ringkasan.meninggal },
    { label: "Total", value: ringkasan.total, tone: "bg-brand-soft text-brand-dark" },
  ];

  return (
    <>
      <PageHeader
        title="Laporan Harian Shift"
        description="Laporan perkembangan per pasien untuk shift pagi, siang, dan malam. Setiap shift memiliki catatan tersendiri."
      />

      <div className="card mb-3 flex items-center justify-between gap-2 p-2">
        <button type="button" className="icon-btn" aria-label="Hari sebelumnya" onClick={() => setDate((d) => addDaysStr(d, -1))}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold">{formatTanggalPanjang(date)}</p>
          {date !== today && (
            <button type="button" onClick={() => setDate(today)} className="text-xs font-medium text-brand-dark hover:underline">
              Kembali ke hari ini
            </button>
          )}
        </div>
        <button
          type="button"
          className="icon-btn disabled:opacity-30"
          aria-label="Hari berikutnya"
          disabled={date >= today}
          onClick={() => setDate((d) => addDaysStr(d, 1))}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <section aria-label="Ringkasan hari ini" className="mb-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {summary.map((s) => (
          <div key={s.label} className={cn("rounded-lg border border-line bg-surface px-2 py-2 text-center", s.tone)}>
            <p className="text-lg font-semibold leading-none">{s.value}</p>
            <p className="mt-1 text-[11px] leading-tight text-ink-muted">{s.label}</p>
          </div>
        ))}
      </section>

      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, no. RM, atau DPJP…"
            aria-label="Cari pasien"
            className="input pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kelompokkan pasien">
          {(["dpjp", "kelompok"] as const).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={groupBy === g}
              onClick={() => setGroupBy(g)}
              className={cn(
                "min-h-[36px] rounded-full border px-3.5 text-sm font-medium transition-colors",
                groupBy === g ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
              )}
            >
              {g === "dpjp" ? "Per DPJP" : "Per Kelompok"}
            </button>
          ))}
          <select value={kelompok} onChange={(e) => setKelompok(e.target.value)} aria-label="Filter kelompok" className="input !min-h-[36px] !w-auto pr-8">
            <option value="">Semua kelompok</option>
            {KELOMPOK.map((k) => (
              <option key={k} value={String(k)}>
                Kelompok {k}
              </option>
            ))}
            <option value="0">Belum ada kelompok</option>
          </select>
        </div>
        <ul className="flex items-center gap-2 text-xs text-ink-muted" aria-label="Kelengkapan laporan">
          {progress.map((p) => {
            const Icon = SHIFT_ICON[p.shift];
            return (
              <li key={p.shift} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1">
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {SHIFT_LABEL[p.shift].replace("Shift ", "")} {p.done}/{roster.length}
              </li>
            );
          })}
        </ul>
        {isNurse && (
          <button
            type="button"
            aria-pressed={onlyMine}
            onClick={() => setOnlyMine((v) => !v)}
            className={cn(
              "min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors",
              onlyMine ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
            )}
          >
            Pasien saya
          </button>
        )}
      </div>

      {roster.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Tidak ada pasien pada tanggal ini" description="Belum ada pasien yang tercatat di ruangan pada tanggal tersebut." />
      ) : rows.length === 0 ? (
        <EmptyState icon={SearchX} title="Pasien tidak ditemukan" description="Coba ubah kata kunci pencarian." />
      ) : (
        <>
          {/* Tablet & desktop: tabel seperti buku Laporan Rawatan */}
          <div className="card hidden overflow-clip md:block">
            <div className="max-h-[calc(100vh-9rem)] overflow-auto">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-wide text-ink-muted shadow-[0_1px_0_0_theme(colors.line)]">
                  <tr>
                    <th scope="col" className="w-10 px-3 py-2 font-medium">No</th>
                    <th scope="col" className="w-[19%] px-3 py-2 font-medium">Pasien</th>
                    <th scope="col" className="w-14 px-3 py-2 font-medium">DPJP</th>
                    {SHIFT_ORDER.map((s) => (
                      <th key={s} scope="col" className={cn("px-3 py-2 font-medium", currentShift === s && "text-brand-dark")}>
                        {SHIFT_LABEL[s].replace("Shift ", "")}
                        <span className="ml-1 font-normal normal-case">{SHIFTS.find((x) => x.value === s)?.jam}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {groups.map(([label, list], gi) => {
                    const offset = groups.slice(0, gi).reduce((n, g) => n + g[1].length, 0);
                    return [
                      <tr key={`g-${label}`} className="bg-slate-100/70">
                        <th colSpan={6} scope="colgroup" className="px-3 py-1.5 text-left text-xs font-semibold text-ink">
                          {label} <span className="font-normal text-ink-muted">· {list.length} pasien</span>
                        </th>
                      </tr>,
                      ...list.map((p, i) => (
                        <tr key={p.id} className={cn("align-top", rowTone(p))}>
                          <td className="px-3 py-2 text-xs text-ink-muted">{offset + i + 1}</td>
                          <td className="px-3 py-2">
                            <Link href={`/pasien/${p.id}`} className="font-medium leading-tight hover:text-brand-dark hover:underline">
                              {p.nama}
                            </Link>
                            <p className="font-mono text-[11px] text-ink-muted">
                              {p.noRekamMedis}
                              {p.kelompok ? ` · Kel. ${p.kelompok}` : ""}
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              <PatientBadges p={p} />
                            </div>
                          </td>
                          <td className="px-3 py-2 text-xs font-medium">{p.dokter}</td>
                          {SHIFT_ORDER.map((s) => (
                            <td key={s} className="px-1.5 py-1.5">
                              <Cell p={p} s={s} />
                            </td>
                          ))}
                        </tr>
                      )),
                    ];
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Smartphone: kartu per pasien dengan tiga baris shift */}
          <div className="space-y-4 md:hidden">
            {groups.map(([label, list]) => (
              <section key={label} aria-label={label}>
                <h3 className="mb-1.5 px-1 text-xs font-semibold text-ink-muted">
                  {label} · {list.length} pasien
                </h3>
                <ul className="space-y-3">
                  {list.map((p) => (
                    <li key={p.id} className={cn("card p-3", rowTone(p))}>
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                        <div className="min-w-0">
                          <Link href={`/pasien/${p.id}`} className="font-semibold leading-tight hover:text-brand-dark hover:underline">
                            {p.nama}
                          </Link>
                          <p className="text-xs text-ink-muted">
                            {p.noRekamMedis} · DPJP {p.dokter}
                            {p.kelompok ? ` · Kel. ${p.kelompok}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <PatientBadges p={p} />
                        </div>
                      </div>
                      <dl className="mt-2 divide-y divide-line rounded-lg border border-line">
                        {SHIFT_ORDER.map((s) => {
                          const Icon = SHIFT_ICON[s];
                          return (
                            <div key={s} className={cn("grid grid-cols-[4.5rem_1fr] items-start gap-2 p-1.5", currentShift === s && "bg-brand-soft/40")}>
                              <dt className="flex items-center gap-1 pt-1.5 text-xs font-medium text-ink-muted">
                                <Icon className="h-3.5 w-3.5" aria-hidden />
                                {SHIFT_LABEL[s].replace("Shift ", "")}
                              </dt>
                              <dd className="min-w-0">
                                <Cell p={p} s={s} />
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}

      <div className="mt-6">
        <ShiftNotePanel date={date} sensus={sensusShift} />
      </div>

      <ReportForm
        open={form !== null}
        onClose={() => setForm(null)}
        patient={form?.patient ?? null}
        tanggal={date}
        shift={form?.shift ?? "pagi"}
        report={form?.report}
        previous={form && !form.report ? previousOf(form.patient, form.shift) : undefined}
      />
    </>
  );
}
