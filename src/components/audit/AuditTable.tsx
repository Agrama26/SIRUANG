"use client";

import { ArrowRight } from "lucide-react";
import type { AuditLog } from "@/types";
import { formatTanggal, formatWaktu } from "@/lib/utils";
import { kategoriAudit, KATEGORI_AUDIT_LABEL } from "@/lib/audit";

/** Badge jenis aktivitas; "Ubah Kelompok" dibedakan dari edit data biasa. */
function AktivitasBadge({ log }: { log: AuditLog }) {
  return kategoriAudit(log) === "kelompok" ? <Badge tone="blue">{KATEGORI_AUDIT_LABEL.kelompok}</Badge> : <AksiBadge aksi={log.aksi} />;
}
import { AksiBadge, Badge, RoleBadge } from "@/components/ui/Badge";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";

function Change({ log }: { log: AuditLog }) {
  if (!log.field) return <span className="text-ink-muted">—</span>;
  return (
    <div className="space-y-1 text-xs">
      <p className="font-medium text-ink">{log.field}</p>
      <p className="break-words text-ink-muted">
        <span className="font-medium">Sebelum:</span> {log.nilaiSebelum ?? "—"}
      </p>
      <p className="break-words text-brand-dark">
        <span className="font-medium">Sesudah:</span> {log.nilaiSesudah ?? "—"}
      </p>
    </div>
  );
}

/** Tabel audit trail (read-only): tidak ada aksi ubah atau hapus. */
export function AuditTable({ logs, showPatient = true }: { logs: AuditLog[]; showPatient?: boolean }) {
  const columns: Column<AuditLog>[] = [
    {
      key: "waktu",
      header: "Waktu",
      cell: (l) => (
        <div className="whitespace-nowrap">
          <p>{formatTanggal(l.waktu)}</p>
          <p className="text-xs text-ink-muted">{formatWaktu(l.waktu)}</p>
        </div>
      ),
    },
    {
      key: "user",
      header: "Pengguna",
      cell: (l) => (
        <div className="space-y-1">
          <p className="font-medium">{l.userNama}</p>
          <RoleBadge role={l.userRole} />
        </div>
      ),
    },
    {
      key: "aksi",
      header: "Aktivitas",
      cell: (l) => (
        <div className="space-y-1">
          <AktivitasBadge log={l} />
          <p className="max-w-[16rem] text-xs text-ink-muted">{l.deskripsi}</p>
        </div>
      ),
    },
    ...(showPatient
      ? [
          {
            key: "pasien",
            header: "Pasien",
            cell: (l: AuditLog) => l.patientNama ?? <span className="text-ink-muted">{l.entitas === "operan" ? "Operan ruangan" : "—"}</span>,
          } satisfies Column<AuditLog>,
        ]
      : []),
    { key: "perubahan", header: "Data yang berubah", cell: (l) => <Change log={l} />, className: "min-w-[14rem]" },
  ];

  return (
    <ResponsiveList
      rows={logs}
      columns={columns}
      rowKey={(l) => l.id}
      mobileCard={(l) => (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <AktivitasBadge log={l} />
            <span className="text-xs text-ink-muted">
              {formatTanggal(l.waktu)}, {formatWaktu(l.waktu)}
            </span>
          </div>
          <p className="text-sm">
            <span className="font-medium">{l.userNama}</span> {l.deskripsi}
          </p>
          <div className="flex items-center gap-2">
            <RoleBadge role={l.userRole} />
            {showPatient && l.patientNama && <span className="text-xs text-ink-muted">Pasien: {l.patientNama}</span>}
          </div>
          {l.field && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs">
              <p className="mb-1.5 font-medium text-ink">{l.field}</p>
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 break-words text-ink-muted">{l.nilaiSebelum ?? "—"}</p>
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                <p className="min-w-0 flex-1 break-words font-medium text-brand-dark">{l.nilaiSesudah ?? "—"}</p>
              </div>
            </div>
          )}
        </div>
      )}
    />
  );
}
