import Image from "next/image";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-200/70", className)} aria-hidden />;
}

/** Layar pemuatan penuh (saat sesi / data dimuat). */
export function PageLoader({ label = "Memuat data…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas" role="status">
      <Image src="/logo.png" alt="Logo LASIEN" width={48} height={48} className="h-12 w-12 animate-pulse object-contain" priority />
      <p className="text-sm text-ink-muted">{label}</p>
    </div>
  );
}
