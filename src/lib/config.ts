/**
 * Pemilihan mode data. Nilai NEXT_PUBLIC_* dibaca saat build/dev server dimulai,
 * jadi setelah mengubah .env.local, restart `npm run dev`.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const wantsSupabase = process.env.NEXT_PUBLIC_USE_DUMMY_DATA === "false";

/** true = aplikasi memakai Supabase (login & data dari database). */
export const USE_SUPABASE = wantsSupabase && url !== "" && key !== "";

/** true = Supabase diminta (USE_DUMMY_DATA=false) tetapi URL / key belum terisi, sehingga jatuh ke data dummy. */
export const SUPABASE_MISCONFIGURED = wantsSupabase && !USE_SUPABASE;
