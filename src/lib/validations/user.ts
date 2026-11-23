import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email wajib diisi").email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const userSchema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter"),
  email: z.string().trim().min(1, "Email wajib diisi").email("Email tidak valid"),
  role: z.enum(["admin", "perawat"]),
});

export const newUserSchema = userSchema.extend({
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export const profileSchema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter"),
});

export const passwordSchema = z
  .object({
    current: z.string().min(1, "Password saat ini wajib diisi"),
    next: z.string().min(6, "Password baru minimal 6 karakter"),
    confirm: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Konfirmasi password tidak sama" });

export type LoginInput = z.infer<typeof loginSchema>;
export type UserInput = z.infer<typeof userSchema>;
export type NewUserInput = z.infer<typeof newUserSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type PasswordInput = z.infer<typeof passwordSchema>;
