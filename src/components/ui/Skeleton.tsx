import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-200/70", className)} aria-hidden />;
}

/** Layar pemuatan penuh (saat sesi / data dimuat). */
export function PageLoader({ label = "Memuat data…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas" role="status">
      <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-xl bg-brand-soft text-brand-dark">
        <HeartPulse className="h-6 w-6" aria-hidden />
      </span>
      <p className="text-sm text-ink-muted">{label}</p>
    </div>
  );
}
