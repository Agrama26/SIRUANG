import { z } from "zod";

/** Laporan perkembangan pasien: satu form per pasien, tanggal, dan shift. */
export const reportSchema = z.object({
  patientId: z.string().min(1, "Pilih pasien"),
  tanggal: z.string().min(1, "Tanggal wajib diisi"),
  shift: z.enum(["pagi", "siang", "malam"]),
  kondisi: z.string().trim().min(2, "Kondisi umum & perilaku wajib diisi").max(1500, "Maksimal 1500 karakter"),
  tandaVital: z.string().trim().max(300, "Maksimal 300 karakter").optional(),
  terapi: z.string().trim().max(1500, "Maksimal 1500 karakter").optional(),
  tindakLanjut: z.string().trim().max(1500, "Maksimal 1500 karakter").optional(),
  catatan: z.string().trim().max(1500, "Maksimal 1500 karakter").optional(),
});

export type ReportInput = z.infer<typeof reportSchema>;

/** Catatan operan & tim dinas per shift. */
export const shiftNoteSchema = z.object({
  tanggal: z.string().min(1, "Tanggal wajib diisi"),
  shift: z.enum(["pagi", "siang", "malam"]),
  timDinas: z.string().trim().max(300, "Maksimal 300 karakter").optional(),
  catatan: z.string().trim().max(2000, "Maksimal 2000 karakter").optional(),
});

export type ShiftNoteInput = z.infer<typeof shiftNoteSchema>;

export const REPORT_KEYS = ["kondisi", "tandaVital", "terapi", "tindakLanjut", "catatan"] as const;
export const REPORT_COLUMN: Record<(typeof REPORT_KEYS)[number], string> = {
  kondisi: "kondisi",
  tandaVital: "tanda_vital",
  terapi: "terapi",
  tindakLanjut: "tindak_lanjut",
  catatan: "catatan",
};

/** Nilai laporan yang sudah dirapikan (string kosong bila tidak diisi). */
export function reportValues(i: ReportInput) {
  return {
    kondisi: i.kondisi.trim(),
    tandaVital: (i.tandaVital ?? "").trim(),
    terapi: (i.terapi ?? "").trim(),
    tindakLanjut: (i.tindakLanjut ?? "").trim(),
    catatan: (i.catatan ?? "").trim(),
  };
}
