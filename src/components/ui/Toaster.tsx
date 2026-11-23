"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { ToastItem } from "@/context/ToastContext";
import { cn } from "@/lib/utils";

const STYLE = {
  success: { icon: CheckCircle2, cls: "text-brand" },
  error: { icon: AlertCircle, cls: "text-red-600" },
  info: { icon: Info, cls: "text-sky-600" },
} as const;

export function Toaster({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:w-96"
    >
      {items.map((t) => {
        const { icon: Icon, cls } = STYLE[t.type];
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex animate-slide-up items-start gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-lg"
          >
            <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", cls)} aria-hidden />
            <p className="flex-1 text-sm">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="-m-1 rounded p-1 text-ink-muted hover:bg-slate-100"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
