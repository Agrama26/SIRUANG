import { Moon, Sun, Sunset, ClipboardList, type LucideIcon } from "lucide-react";
import type { DailyReport, Shift, User } from "@/types";
import { SHIFTS, SHIFT_LABEL } from "@/lib/constants";
import { formatTanggalPanjang, formatWaktu } from "@/lib/utils";
import { ShiftBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export const SHIFT_ICON: Record<Shift, LucideIcon> = { pagi: Sun, siang: Sunset, malam: Moon };

/** Isi laporan dalam bentuk daftar label-nilai (read-only). */
export function ReportBody({ report }: { report: DailyReport }) {
  const rows: [string, string | undefined][] = [
    ["Kondisi", report.kondisi],
    ["Keluhan", report.keluhan],
    ["Tindakan / perawatan", report.tindakan],
    ["Perkembangan", report.perkembangan],
    ["Catatan tambahan", report.catatan],
  ];
  return (
    <dl className="space-y-2.5 text-sm">
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">{k}</dt>
            <dd className="mt-0.5 whitespace-pre-line">{v}</dd>
          </div>
        ))}
    </dl>
  );
}

export function ReportCard({ report, perawat }: { report: DailyReport; perawat?: string }) {
  return (
    <article className="card flex h-full flex-col p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <ShiftBadge shift={report.shift} />
        <span className="text-xs text-ink-muted">{formatWaktu(report.createdAt)}</span>
      </header>
      <ReportBody report={report} />
      <footer className="mt-auto border-t border-line pt-3 text-xs text-ink-muted">
        <p>Oleh {perawat ?? "—"}</p>
        {report.updatedAt && <p>Diperbarui pukul {formatWaktu(report.updatedAt)}</p>}
      </footer>
    </article>
  );
}

/** Riwayat laporan pasien per tanggal; setiap shift menjadi catatan tersendiri (tidak digabung). */
export function ReportTimeline({ reports, users }: { reports: DailyReport[]; users: User[] }) {
  if (reports.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Belum ada laporan"
        description="Laporan perkembangan pasien per shift akan muncul di sini setelah perawat mengisinya."
      />
    );
  }

  const dates = Array.from(new Set(reports.map((r) => r.tanggal))).sort((a, b) => b.localeCompare(a));
  const nameOf = (id: string) => users.find((u) => u.id === id)?.nama;

  return (
    <div className="space-y-6">
      {dates.map((date) => (
        <section key={date} aria-label={formatTanggalPanjang(date)}>
          <h3 className="mb-2 text-sm font-semibold">{formatTanggalPanjang(date)}</h3>
          <div className="grid gap-3 md:grid-cols-3">
            {SHIFTS.map((s) => {
              const rep = reports.find((r) => r.tanggal === date && r.shift === s.value);
              if (rep) return <ReportCard key={s.value} report={rep} perawat={nameOf(rep.perawatId)} />;
              const Icon = SHIFT_ICON[s.value];
              return (
                <div
                  key={s.value}
                  className="flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-slate-50/60 p-4 text-center text-xs text-ink-muted"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  Belum ada laporan {SHIFT_LABEL[s.value].toLowerCase()}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
