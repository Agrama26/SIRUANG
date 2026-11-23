import { z } from "zod";

export const patientSchema = z.object({
  noRekamMedis: z.string().trim().min(1, "No. rekam medis wajib diisi").max(30, "Maksimal 30 karakter"),
  nama: z.string().trim().min(2, "Nama minimal 2 karakter"),
  jenisKelamin: z.enum(["L", "P"], { errorMap: () => ({ message: "Pilih jenis kelamin" }) }),
  umur: z
    .number({ invalid_type_error: "Umur wajib diisi", required_error: "Umur wajib diisi" })
    .int("Umur harus bilangan bulat")
    .min(0, "Umur tidak valid")
    .max(120, "Umur tidak valid"),
  tanggalMasuk: z.string().min(1, "Tanggal masuk wajib diisi"),
  diagnosis: z.string().trim().min(2, "Diagnosis wajib diisi"),
  dokter: z.string().trim().min(2, "Nama dokter wajib diisi"),
  kamar: z.string().trim().min(1, "Kamar / tempat tidur wajib diisi"),
  status: z.enum(["dirawat", "persiapan_keluar", "sudah_keluar"]),
  perawatPJId: z.string().optional(),
});

export type PatientInput = z.infer<typeof patientSchema>;
