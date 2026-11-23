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
}

/** Tabel di tablet/desktop, otomatis menjadi daftar kartu di smartphone. */
export function ResponsiveList<T>({ rows, columns, rowKey, mobileCard, onRowClick }: ResponsiveListProps<T>) {
  return (
    <>
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className={cn("px-4 py-3 font-medium", c.className)}>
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
                  className={cn("align-top transition-colors hover:bg-slate-50/70", onRowClick && "cursor-pointer")}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cn("px-4 py-3", c.className)}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className={cn("card p-4", onRowClick && "cursor-pointer active:bg-slate-50")}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {mobileCard(row)}
          </li>
        ))}
      </ul>
    </>
  );
}
