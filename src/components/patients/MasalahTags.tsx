import type { MasalahKeperawatan } from "@/types";
import { MASALAH_LABEL, MASALAH_SINGKAT } from "@/lib/constants";

/** Daftar masalah keperawatan sebagai tag kecil (boleh lebih dari satu). */
export function MasalahTags({ masalah, empty = "—" }: { masalah?: MasalahKeperawatan[]; empty?: string }) {
  if (!masalah || masalah.length === 0) return <span className="text-ink-muted">{empty}</span>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {masalah.map((m) => (
        <span key={m} title={MASALAH_LABEL[m]} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">
          {MASALAH_SINGKAT[m]}
        </span>
      ))}
    </span>
  );
}
