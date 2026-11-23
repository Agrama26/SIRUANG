import { z } from "zod";

export const reportSchema = z.object({
  patientId: z.string().min(1, "Pilih pasien"),
  tanggal: z.string().min(1, "Tanggal wajib diisi"),
  shift: z.enum(["pagi", "siang", "malam"]),
  kondisi: z.string().min(2, "Kondisi wajib diisi"),
  keluhan: z.string().min(2, "Keluhan wajib diisi"),
  tindakan: z.string().min(2, "Tindakan wajib diisi"),
  perkembangan: z.string().min(2, "Perkembangan wajib diisi"),
  catatan: z.string().optional(),
});

export type ReportInput = z.infer<typeof reportSchema>;
