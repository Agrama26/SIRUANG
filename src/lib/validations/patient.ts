import { z } from "zod";

const opsional = z.string().trim().max(80, "Maksimal 80 karakter").optional();
const pilihan = <T extends [string, ...string[]]>(values: T) => z.union([z.enum(values), z.literal("")]).optional();

export const patientSchema = z
  .object({
    noRekamMedis: z.string().trim().min(1, "No. rekam medis wajib diisi").max(30, "Maksimal 30 karakter"),
    nama: z.string().trim().min(2, "Nama minimal 2 karakter"),
    umur: z
      .number({ invalid_type_error: "Umur wajib diisi", required_error: "Umur wajib diisi" })
      .int("Umur harus bilangan bulat")
      .min(0, "Umur tidak valid")
      .max(120, "Umur tidak valid"),
    desa: opsional,
    kecamatan: opsional,
    kabupaten: opsional,
    dokter: z.string().trim().min(1, "DPJP wajib diisi").max(80, "Maksimal 80 karakter"),
    jaminan: opsional,
    kelompok: pilihan(["1", "2", "3", "4", "5", "6", "7", "8"]),
    tanggalMasuk: z.string().min(1, "Tanggal masuk RSJ wajib diisi"),
    pindahanDari: opsional,
    tanggalPindah: z.string().optional(),
    masalahKeperawatan: z.array(z.enum(["pk_rpk", "halusinasi", "waham", "isos", "hdr", "dpd", "rbd"])).optional(),
    ketergantungan: pilihan(["total", "parsial", "mandiri"]),
    status: z.enum(["dirawat", "persiapan_keluar", "sudah_keluar"]),
    rencanaKeluar: pilihan(["dijemput", "dropping"]),
    perawatPJId: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.status === "persiapan_keluar" && !v.rencanaKeluar) {
      ctx.addIssue({ code: "custom", path: ["rencanaKeluar"], message: "Pilih rencana pulang (dijemput / dropping)" });
    }
    if (v.pindahanDari && !v.tanggalPindah) {
      ctx.addIssue({ code: "custom", path: ["tanggalPindah"], message: "Isi tanggal pindah ke ruangan ini" });
    }
    if (v.tanggalPindah && v.tanggalMasuk && v.tanggalPindah < v.tanggalMasuk) {
      ctx.addIssue({ code: "custom", path: ["tanggalPindah"], message: "Tanggal pindah tidak boleh sebelum tanggal masuk RSJ" });
    }
  });

export type PatientInput = z.infer<typeof patientSchema>;
