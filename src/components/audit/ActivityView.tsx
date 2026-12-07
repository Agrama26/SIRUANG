"use client";

import { useMemo, useState } from "react";
import { ShieldCheck, SearchX } from "lucide-react";
import { useData } from "@/context/DataContext";
import { isoToDateStr } from "@/lib/utils";
import { kategoriAudit } from "@/lib/audit";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { AuditFilters, EMPTY_AUDIT_FILTER, type AuditFilterState } from "./AuditFilters";
import { AuditTable } from "./AuditTable";

const PAGE = 25;

/** Halaman audit trail (khusus kepala ruangan). Hanya baca: tidak ada aksi ubah atau hapus. */
export function ActivityView() {
  const { auditLogs, users, patients } = useData();
  const [filter, setFilter] = useState<AuditFilterState>(EMPTY_AUDIT_FILTER);
  const [limit, setLimit] = useState(PAGE);

  const rows = useMemo(
    () =>
      auditLogs
        .filter((l) => !filter.userId || l.userId === filter.userId)
        .filter((l) => !filter.patientId || l.patientId === filter.patientId)
        .filter((l) => !filter.kategori || kategoriAudit(l) === filter.kategori)
        .filter((l) => {
          const d = isoToDateStr(l.waktu);
          return (!filter.from || d >= filter.from) && (!filter.to || d <= filter.to);
        })
        .sort((a, b) => b.waktu.localeCompare(a.waktu)),
    [auditLogs, filter]
  );

  const hasFilter = Object.values(filter).some(Boolean);
  const shown = rows.slice(0, limit);

  return (
    <>
      <PageHeader
        title="Audit Trail"
        description="Catatan otomatis siapa yang menambah atau mengubah data, apa yang berubah, dan kapan. Catatan ini tidak dapat diubah atau dihapus."
      />

      <AuditFilters
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setLimit(PAGE);
        }}
        users={users}
        patients={[...patients].sort((a, b) => a.nama.localeCompare(b.nama, "id"))}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={hasFilter ? SearchX : ShieldCheck}
          title={hasFilter ? "Tidak ada aktivitas yang cocok" : "Belum ada aktivitas"}
          description={hasFilter ? "Ubah atau reset filter untuk melihat aktivitas lain." : "Aktivitas pengguna akan tercatat otomatis di sini."}
        />
      ) : (
        <>
          <p className="mb-2 text-xs text-ink-muted">
            Menampilkan {shown.length} dari {rows.length} aktivitas
          </p>
          <AuditTable logs={shown} />
          {rows.length > shown.length && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setLimit((n) => n + PAGE)}
                className="min-h-[44px] rounded-lg border border-line bg-surface px-5 text-sm font-medium hover:bg-slate-50"
              >
                Tampilkan lebih banyak
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
