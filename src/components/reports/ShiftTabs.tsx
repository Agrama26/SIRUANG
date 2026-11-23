"use client";

import type { Shift } from "@/types";
import { SHIFTS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { SHIFT_ICON } from "./ReportTimeline";

/** Pemilih shift Pagi / Siang / Malam beserta progres laporan yang sudah terisi. */
export function ShiftTabs({
  value,
  onChange,
  progress,
}: {
  value: Shift;
  onChange: (s: Shift) => void;
  progress: Record<Shift, { done: number; total: number }>;
}) {
  return (
    <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Pilih shift">
      {SHIFTS.map((s) => {
        const active = value === s.value;
        const Icon = SHIFT_ICON[s.value];
        const { done, total } = progress[s.value];
        return (
          <button
            key={s.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(s.value)}
            className={cn(
              "flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2 text-center transition-colors",
              active ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
            )}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Icon className="h-4 w-4" aria-hidden />
              {s.label}
            </span>
            <span className="hidden text-[11px] sm:block">{s.jam}</span>
            <span className="text-xs">
              {done}/{total} terisi
            </span>
          </button>
        );
      })}
    </div>
  );
}
