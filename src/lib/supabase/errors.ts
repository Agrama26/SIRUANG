interface DbErrorLike {
  message?: string;
  code?: string;
}

const isNetwork = (m: string) => /failed to fetch|networkerror|load failed|fetch failed/i.test(m);

/** Ubah galat Supabase/PostgREST menjadi pesan Indonesia yang bisa ditindaklanjuti pengguna. */
export function friendlyError(e: DbErrorLike, context?: "patients" | "reports" | "profiles"): string {
  const m = e.message ?? "";
  if (isNetwork(m)) {
    return "Tidak dapat terhubung ke Supabase. Periksa koneksi internet serta NEXT_PUBLIC_SUPABASE_URL di .env.local.";
  }
  if (e.code === "23505") {
    if (context === "patients") return "No. rekam medis sudah terdaftar.";
    if (context === "reports") {
      return "Laporan untuk pasien, tanggal, dan shift ini sudah ada. Data sudah dimuat ulang, silakan ubah laporan yang ada.";
    }
    return "Data sudah ada.";
  }
  if (e.code === "42P01" || /relation .* does not exist|could not find the table/i.test(m)) {
    return "Tabel belum ada di database. Jalankan supabase/migrations/0001_init.sql lalu 0002_fixes.sql di SQL Editor.";
  }
  if (e.code === "42501" || /row-level security|permission denied/i.test(m)) {
    return "Anda tidak memiliki wewenang untuk tindakan ini.";
  }
  if (/jwt expired|invalid jwt/i.test(m)) return "Sesi berakhir. Silakan masuk kembali.";
  if (/invalid api key|apikey/i.test(m)) return "API key Supabase tidak valid. Periksa NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.";
  return m || "Terjadi kesalahan pada database.";
}

export function dbError(e: DbErrorLike, context?: "patients" | "reports" | "profiles"): Error {
  return new Error(friendlyError(e, context));
}

export function authErrorMessage(e: DbErrorLike): string {
  const m = e.message ?? "";
  if (/invalid login credentials/i.test(m)) return "Email atau password salah.";
  if (/email not confirmed/i.test(m)) {
    return "Email akun belum dikonfirmasi. Saat membuat akun di Supabase, centang \"Auto Confirm User\".";
  }
  return friendlyError(e);
}
