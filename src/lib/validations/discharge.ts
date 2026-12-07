import { z } from "zod";

export const dischargeSchema = z
  .object({
    jenisKeluar: z.enum(["dropping", "dijemput", "dipindahkan", "pulang_paksa", "meninggal"], {
      errorMap: () => ({ message: "Pilih keterangan keluar" }),
    }),
    tanggalKeluar: z.string().min(1, "Tanggal keluar wajib diisi"),
    tujuanPindah: z.string().trim().max(80, "Maksimal 80 karakter").optional(),
    keterangan: z.string().trim().max(500, "Maksimal 500 karakter").optional(),
  })
  .superRefine((v, ctx) => {
    if (v.jenisKeluar === "dipindahkan" && !v.tujuanPindah) {
      ctx.addIssue({ code: "custom", path: ["tujuanPindah"], message: "Isi ruang tujuan (mis. SERUNE)" });
    }
  });

export type DischargeInput = z.infer<typeof dischargeSchema>;
