import { z } from "zod";

/** Laporan rawatan: satu catatan bebas per pasien per shift. */
export const reportSchema = z.object({
  patientId: z.string().min(1, "Pilih pasien"),
  tanggal: z.string().min(1, "Tanggal wajib diisi"),
  shift: z.enum(["pagi", "siang", "malam"]),
  catatan: z.string().trim().min(2, "Catatan wajib diisi").max(2000, "Maksimal 2000 karakter"),
});

export type ReportInput = z.infer<typeof reportSchema>;
