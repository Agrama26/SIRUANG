import type { AuditLog } from "@/types";
import { formatWaktuRelatif, initials } from "@/lib/utils";
import { AksiBadge } from "@/components/ui/Badge";

export function RecentActivity({ logs, showUser = true }: { logs: AuditLog[]; showUser?: boolean }) {
  if (logs.length === 0) {
    return <p className="py-8 text-center text-sm text-ink-muted">Belum ada aktivitas tercatat.</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {logs.map((l) => (
        <li key={l.id} className="flex items-start gap-3 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-dark">
            {initials(l.userNama)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              {showUser && <span className="font-medium">{l.userNama} </span>}
              {l.deskripsi}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">{formatWaktuRelatif(l.waktu)}</p>
          </div>
          <AksiBadge aksi={l.aksi} />
        </li>
      ))}
    </ul>
  );
}
