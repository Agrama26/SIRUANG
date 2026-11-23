"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, FilePlus2, Pencil, Search, SearchX } from "lucide-react";
import type { DailyReport, Patient, Shift } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { canWriteReport } from "@/lib/permissions";
import { SHIFT_LABEL } from "@/lib/constants";
import { addDaysStr, cn, formatTanggalPanjang, getShiftContext, todayStr } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/Badge";
import { ReportBody } from "./ReportTimeline";
import { ReportForm } from "./ReportForm";
import { ShiftTabs } from "./ShiftTabs";

interface FormState {
  patient: Patient;
  report?: DailyReport;
}

export function DailyReportsView() {
  const { user } = useAuth();
  const { patients, reports, users } = useData();

  const initial = useMemo(() => getShiftContext(), []);
  const [date, setDate] = useState(initial.date);
  const [shift, setShift] = useState<Shift>(initial.shift);
  const [q, setQ] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);

  const today = todayStr();

  /** Pasien yang relevan pada tanggal terpilih: yang aktif sekarang, atau yang masih di ruangan pada hari itu. */
  const relevant = useMemo(
    () =>
      patients.filter((p) => {
        const masukOk = p.tanggalMasuk.slice(0, 10) <= date;
        if (!masukOk) return false;
        if (p.status !== "sudah_keluar") return true;
        return reports.some((r) => r.patientId === p.id && r.tanggal === date);
      }),
    [patients, reports, date]
  );

  const reportOf = (pid: string, s: Shift) => reports.find((r) => r.patientId === pid && r.tanggal === date && r.shift === s);

  const progress = useMemo(() => {
    const res = {} as Record<Shift, { done: number; total: number }>;
    (["pagi", "siang", "malam"] as Shift[]).forEach((s) => {
      res[s] = {
        done: relevant.filter((p) => reports.some((r) => r.patientId === p.id && r.tanggal === date && r.shift === s)).length,
        total: relevant.length,
      };
    });
    return res;
  }, [relevant, reports, date]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return relevant
      .filter((p) => !onlyMine || p.perawatPJId === user?.id)
      .filter((p) => !term || p.nama.toLowerCase().includes(term) || p.noRekamMedis.toLowerCase().includes(term))
      .sort((a, b) => a.kamar.localeCompare(b.kamar, "id", { numeric: true }));
  }, [relevant, onlyMine, q, user?.id]);

  if (!user) return null;
  const nameOf = (id: string) => users.find((u) => u.id === id)?.nama ?? "—";
  const isNurse = user.role === "perawat";

  return (
    <>
      <PageHeader
        title="Laporan Harian"
        description={
          isNurse
            ? "Isi laporan perkembangan pasien untuk setiap shift. Setiap shift memiliki catatan tersendiri."
            : "Pantau dan isi laporan perkembangan pasien dari shift pagi hingga malam."
        }
      />

      <div className="card mb-4 flex items-center justify-between gap-2 p-2">
        <button
          type="button"
          className="icon-btn"
          aria-label="Hari sebelumnya"
          onClick={() => setDate((d) => addDaysStr(d, -1))}
        >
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

      <ShiftTabs value={shift} onChange={setShift} progress={progress} />

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari pasien…"
            aria-label="Cari pasien"
            className="input pl-9"
          />
        </div>
        {isNurse && (
          <button
            type="button"
            aria-pressed={onlyMine}
            onClick={() => setOnlyMine((v) => !v)}
            className={cn(
              "min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors",
              onlyMine ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
            )}
          >
            Pasien saya
          </button>
        )}
      </div>

      <div className="mt-4">
        {relevant.length === 0 ? (
          <EmptyState icon={ClipboardList} title="Tidak ada pasien pada tanggal ini" description="Belum ada pasien yang tercatat di ruangan pada tanggal tersebut." />
        ) : rows.length === 0 ? (
          <EmptyState icon={SearchX} title="Pasien tidak ditemukan" description="Coba ubah kata kunci pencarian." />
        ) : (
          <ul className="space-y-3">
            {rows.map((p) => {
              const rep = reportOf(p.id, shift);
              const can = canWriteReport(user, p, date, rep);
              return (
                <li key={p.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/pasien/${p.id}`} className="font-semibold hover:text-brand-dark hover:underline">
                          {p.nama}
                        </Link>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {p.kamar} · {p.diagnosis}
                      </p>
                    </div>
                    {rep ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-dark">
                        <CheckCircle2 className="h-4 w-4" aria-hidden /> Sudah dilaporkan
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-amber-600">Belum ada laporan</span>
                    )}
                  </div>

                  {rep && (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3">
                      <ReportBody report={rep} />
                      <p className="mt-3 border-t border-line pt-2 text-xs text-ink-muted">
                        {SHIFT_LABEL[shift]} · oleh {nameOf(rep.perawatId)}
                      </p>
                    </div>
                  )}

                  {can && (
                    <div className="mt-3">
                      <Button
                        variant={rep ? "secondary" : "primary"}
                        size="sm"
                        className="w-full sm:w-auto"
                        onClick={() => setForm({ patient: p, report: rep })}
                      >
                        {rep ? (
                          <>
                            <Pencil className="h-4 w-4" aria-hidden /> Ubah laporan
                          </>
                        ) : (
                          <>
                            <FilePlus2 className="h-4 w-4" aria-hidden /> Isi laporan
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ReportForm
        open={form !== null}
        onClose={() => setForm(null)}
        patient={form?.patient ?? null}
        tanggal={date}
        shift={shift}
        report={form?.report}
      />
    </>
  );
}
