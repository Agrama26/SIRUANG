import type { ReactNode } from "react";
import type { AuditAction, JenisKeluar, PatientStatus, Role, Shift } from "@/types";
import { AKSI_LABEL, JENIS_KELUAR_LABEL, ROLE_LABEL, SHIFT_LABEL, STATUS_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Tone = "green" | "amber" | "slate" | "blue" | "violet" | "red";

const TONES: Record<Tone, { box: string; dot: string }> = {
  green: { box: "bg-brand-soft text-brand-dark", dot: "bg-brand" },
  amber: { box: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  slate: { box: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  blue: { box: "bg-sky-50 text-sky-700", dot: "bg-sky-500" },
  violet: { box: "bg-violet-50 text-violet-700", dot: "bg-violet-500" },
  red: { box: "bg-red-50 text-red-700", dot: "bg-red-500" },
};

export function Badge({
  tone = "slate",
  dot = true,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        t.box,
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} aria-hidden />}
      {children}
    </span>
  );
}

const STATUS_TONE: Record<PatientStatus, Tone> = {
  dirawat: "green",
  persiapan_keluar: "amber",
  sudah_keluar: "slate",
};
export function StatusBadge({ status }: { status: PatientStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

const SHIFT_TONE: Record<Shift, Tone> = { pagi: "amber", siang: "blue", malam: "violet" };
export function ShiftBadge({ shift }: { shift: Shift }) {
  return <Badge tone={SHIFT_TONE[shift]}>{SHIFT_LABEL[shift]}</Badge>;
}

const AKSI_TONE: Record<AuditAction, Tone> = {
  tambah: "green",
  edit: "blue",
  update: "amber",
  discharge: "violet",
};
export function AksiBadge({ aksi }: { aksi: AuditAction }) {
  return <Badge tone={AKSI_TONE[aksi]}>{AKSI_LABEL[aksi]}</Badge>;
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <Badge tone={role === "admin" ? "violet" : "slate"} dot={false}>
      {ROLE_LABEL[role]}
    </Badge>
  );
}

const KELUAR_TONE: Record<JenisKeluar, Tone> = {
  dijemput: "green",
  dropping: "amber",
  dipindahkan: "blue",
  pulang_paksa: "red",
  meninggal: "slate",
};
/** Kategori keluar: Dijemput, Dropping, Dipindahkan (ke ruang X), Pulang Paksa, Meninggal. */
export function KeluarBadge({ jenis, tujuan }: { jenis?: JenisKeluar; tujuan?: string }) {
  if (!jenis) return <span className="text-ink-muted">—</span>;
  return (
    <Badge tone={KELUAR_TONE[jenis]}>
      {JENIS_KELUAR_LABEL[jenis]}
      {jenis === "dipindahkan" && tujuan ? ` ke ${tujuan}` : ""}
    </Badge>
  );
}

export function KelompokBadge({ kelompok }: { kelompok?: number }) {
  if (!kelompok) return <span className="text-ink-muted">—</span>;
  return (
    <Badge tone="slate" dot={false}>
      Kel. {kelompok}
    </Badge>
  );
}

/** Peringatan DAS: selisih hari negatif = sudah lewat. */
export function DasBadge({ das, selisih }: { das: number; selisih: number }) {
  const label = selisih < 0 ? `lewat ${-selisih} hari` : selisih === 0 ? "hari ini" : `H-${selisih}`;
  return <Badge tone={selisih <= 0 ? "red" : "amber"}>{`DAS ${das} · ${label}`}</Badge>;
}

export function RencanaBadge({ rencana }: { rencana?: "dijemput" | "dropping" }) {
  if (!rencana) return null;
  return <Badge tone="amber" dot={false}>{`Rencana: ${rencana === "dijemput" ? "dijemput" : "dropping"}`}</Badge>;
}
