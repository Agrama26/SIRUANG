import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Kelas untuk th & td, mis. "hidden xl:table-cell" untuk menyembunyikan di layar kecil. */
  className?: string;
}

interface ResponsiveListProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Tampilan kartu untuk layar kecil (di bawah 768px). */
  mobileCard: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  /** Baris lebih rapat agar lebih banyak data terlihat tanpa scroll. */
  compact?: boolean;
}

/** Tabel di tablet/desktop, otomatis menjadi daftar kartu di smartphone. */
export function ResponsiveList<T>({ rows, columns, rowKey, mobileCard, onRowClick, compact }: ResponsiveListProps<T>) {
  return (
    <>
      <div className="card hidden overflow-clip md:block">
        <div className="max-h-[calc(100vh-11rem)] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-wide text-ink-muted shadow-[0_1px_0_0_theme(colors.line)]">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className={cn("font-medium", compact ? "px-3 py-2" : "px-4 py-3", c.className)}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn("transition-colors hover:bg-slate-50/70", compact ? "align-middle" : "align-top", onRowClick && "cursor-pointer")}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cn(compact ? "px-3 py-1.5" : "px-4 py-3", c.className)}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ul className={cn("md:hidden", compact ? "space-y-2" : "space-y-3")}>
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className={cn("card", compact ? "p-3" : "p-4", onRowClick && "cursor-pointer active:bg-slate-50")}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {mobileCard(row)}
          </li>
        ))}
      </ul>
    </>
  );
}
