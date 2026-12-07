import type { DailyReport } from "@/types";

export const REPORT_FIELDS: { key: "kondisi" | "tandaVital" | "terapi" | "tindakLanjut" | "catatan"; label: string; singkat: string }[] = [
  { key: "kondisi", label: "Kondisi umum & perilaku", singkat: "Kondisi" },
  { key: "tandaVital", label: "Tanda vital", singkat: "TV" },
  { key: "terapi", label: "Terapi / tindakan", singkat: "Terapi" },
  { key: "tindakLanjut", label: "Status administrasi & tindak lanjut", singkat: "Tindak lanjut" },
  { key: "catatan", label: "Catatan tambahan", singkat: "Catatan" },
];

/** Satu teks ringkas dari seluruh isian laporan (untuk ekspor dan pencarian). */
export function ringkasLaporan(r: Pick<DailyReport, "kondisi" | "tandaVital" | "terapi" | "tindakLanjut" | "catatan">): string {
  return REPORT_FIELDS.filter((f) => r[f.key]).map((f, i) => (i === 0 ? r[f.key] : `${f.singkat}: ${r[f.key]}`)).join(" | ");
}
