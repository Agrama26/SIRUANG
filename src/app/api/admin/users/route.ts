import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { newUserSchema } from "@/lib/validations/user";

/**
 * Membuat akun login + profil. Hanya untuk kepala ruangan (admin).
 * Dijalankan di server karena membuat akun Supabase Auth membutuhkan SERVICE ROLE KEY,
 * yang tidak boleh sampai ke browser (karena itu tidak diawali NEXT_PUBLIC_).
 */
export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const noSession = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon) return fail("Supabase belum dikonfigurasi di server.", 500);
  if (!service) {
    return fail("SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local (diperlukan untuk membuat akun). Restart server setelah mengisinya.", 500);
  }

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return fail("Tidak terautentikasi.", 401);

  const parsed = newUserSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Data akun tidak valid.", 400);
  const { nama, email, role, password } = parsed.data;

  // Klien atas nama pemanggil: RLS berlaku dan audit trail mencatat pelaku yang benar.
  const asCaller = createClient(url, anon, { ...noSession, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: who, error: whoError } = await asCaller.auth.getUser(token);
  if (whoError || !who.user) return fail("Sesi tidak valid. Silakan masuk kembali.", 401);

  const { data: caller } = await asCaller.from("profiles").select("role, aktif").eq("id", who.user.id).maybeSingle();
  if (!caller || caller.role !== "admin" || !caller.aktif) {
    return fail("Hanya kepala ruangan yang dapat menambah akun.", 403);
  }

  const admin = createClient(url, service, noSession);
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: email.toLowerCase(),
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    const msg = createError?.message ?? "";
    if (/already|registered|exists/i.test(msg)) return fail("Email sudah terdaftar.", 409);
    return fail(`Gagal membuat akun: ${msg || "tidak diketahui"}`, 400);
  }

  const { error: profileError } = await asCaller
    .from("profiles")
    .insert({ id: created.user.id, nama, email: email.toLowerCase(), role });
  if (profileError) {
    // Batalkan akun login agar tidak ada akun tanpa profil.
    await admin.auth.admin.deleteUser(created.user.id);
    return fail(`Gagal menyimpan profil: ${profileError.message}`, 500);
  }

  return NextResponse.json({ ok: true });
}
