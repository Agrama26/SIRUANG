# SIRUANG — Sistem Manajemen Pasien Ruangan

Aplikasi web untuk perawat dan kepala ruangan: pasien masuk/keluar, laporan
perkembangan per shift (pagi, siang, malam), dan audit trail perubahan data.

## Teknologi
Next.js 14 (App Router) · TypeScript · Tailwind CSS · Recharts · Lucide Icons ·
React Hook Form + Zod · jsPDF / SheetJS (ekspor) · Supabase (skema siap, belum disambungkan)

## Menjalankan
```bash
npm install
npm run dev        # http://localhost:3000
```

Saat ini aplikasi berjalan **tanpa backend** memakai data dummy yang disimpan di
`localStorage` browser. Untuk mengembalikan data dummy awal, hapus `siruang:db:v1`
dan `siruang:session:v1` di localStorage.

### Akun demo (password: `password123`)
| Role | Email |
|------|-------|
| Kepala Ruangan (admin) | `kepala@siruang.id` |
| Perawat | `maulida@siruang.id`, `rizki@siruang.id`, `nurul@siruang.id`, `fadhli@siruang.id` |

## Hak akses
| Fitur | Kepala Ruangan | Perawat |
|-------|:---:|:---:|
| Dashboard, Data Pasien, Riwayat Pasien | ✔ semua pasien | ✔ |
| Tambah pasien | ✔ | ✔ (otomatis jadi penanggung jawab) |
| Edit / pulangkan pasien | ✔ semua pasien aktif | hanya pasien yang menjadi tanggung jawabnya |
| Isi / ubah laporan shift | ✔ (hari ini & kemarin; ubah hanya laporan miliknya) | ✔ (hari ini & kemarin; ubah hanya laporan miliknya) |
| Aktivitas Pengguna (audit trail) | ✔ | ✘ |
| Laporan & Rekapitulasi + ekspor | ✔ | ✘ |
| Kelola akun pengguna | ✔ | ✘ |

## Aturan penting
- **Pasien tidak pernah dihapus.** Discharge hanya mengubah status dan tanggal keluar; data pindah ke Riwayat Pasien.
- **Satu catatan per shift.** Laporan unik per pasien + tanggal + shift; shift tidak digabung.
- **Audit trail otomatis & append-only.** Setiap tambah/edit/update/discharge mencatat pengguna, role, nilai sebelum & sesudah, dan waktu. Tidak ada antarmuka untuk mengubah atau menghapusnya.

## Struktur
```
src/
  app/                 login/ dan (app)/ (dashboard, pasien, laporan-harian,
                       riwayat-pasien, aktivitas, rekapitulasi, pengaturan)
  components/          layout, ui, dashboard, patients, reports, audit, settings
  context/             DataContext (pemilih mode), DummyProvider, SupabaseProvider, Toast
  lib/                 permissions, rbac, audit, export, utils, validations
  data/dummy.ts        data dummy (tanggal relatif terhadap hari ini)
supabase/migrations/   0001_init.sql (tabel, RLS, trigger audit), 0002_fixes.sql (perbaikan), 0003_admin_reports.sql (admin boleh isi laporan), 0004_sesuai_excel.sql (field & laporan sesuai Excel Ruang Jeumpa), 0005_kelompok_operan.sql (kelompok 1–8, masalah jamak, laporan rinci, operan & tim dinas)
supabase/seed_admin.sql  membuat akun Kepala Ruangan pertama
src/app/api/admin/users  route server pembuat akun (memakai service role key)
```

## Menyambungkan Supabase

Aplikasi punya dua mode yang dipilih lewat `.env.local`:

| Mode | Syarat | Data |
|------|--------|------|
| Dummy | `NEXT_PUBLIC_USE_DUMMY_DATA=true` (atau URL/key kosong) | `localStorage` browser, hanya untuk mencoba tampilan |
| Supabase | `NEXT_PUBLIC_USE_DUMMY_DATA=false` + URL + anon key terisi | PostgreSQL + Supabase Auth, dibagi antar perangkat |

### Langkah (sekali saja)
1. **Buat tabel.** Supabase Dashboard -> SQL Editor, jalankan **berurutan**:
   `0001_init.sql`, `0002_fixes.sql`, `0003_admin_reports.sql`, `0004_sesuai_excel.sql`, lalu `0005_kelompok_operan.sql` (semuanya di `supabase/migrations/`).
   (0002 wajib: tanpanya perawat tidak bisa memulangkan pasien. 0003 wajib agar kepala ruangan dapat mengisi laporan. 0004 wajib untuk field baru: alamat, jaminan, pindahan, masalah keperawatan, ketergantungan, jenis keluar, dan catatan per shift.)
2. **Buat akun Kepala Ruangan pertama.** Authentication -> Users -> *Add user* -> *Create new user*,
   isi email + password dan **centang "Auto Confirm User"**. Lalu buka `supabase/seed_admin.sql`,
   ganti email di dalamnya, dan jalankan di SQL Editor.
3. **Isi `.env.local`** (salin dari `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari Project Settings -> API.
   - `SUPABASE_SERVICE_ROLE_KEY` (rahasia, hanya server) agar menu *Tambah Akun* bisa membuat akun login.
   - `NEXT_PUBLIC_USE_DUMMY_DATA=false`
4. **Restart** `npm run dev`, lalu login dengan akun dari langkah 2.
   Akun perawat ditambahkan dari **Pengaturan Akun -> Tambah Akun**.
5. *(Disarankan)* Authentication -> Sign In / Providers -> matikan **Allow new users to sign up**,
   agar akun hanya dibuat oleh kepala ruangan.

### Jika tidak berhasil
| Gejala | Penyebab | Solusi |
|--------|----------|--------|
| Banner kuning "Supabase belum tersambung" di halaman login | URL/key kosong, tapi mode Supabase diminta | Isi `.env.local`, restart server |
| Kotak "Akun demo" masih muncul | Aplikasi masih mode dummy | Pastikan `USE_DUMMY_DATA=false`, URL dan key terisi, lalu restart |
| "Email atau password salah" | Akun belum dibuat di Authentication | Langkah 2 |
| "Email akun belum dikonfirmasi" | Akun dibuat tanpa Auto Confirm | Hapus akun lalu buat ulang dengan Auto Confirm |
| "Akun ini belum terdaftar di aplikasi…" | Ada di Authentication tapi belum ada baris di `profiles` | Jalankan `seed_admin.sql` |
| "Tabel belum ada di database" | SQL belum dijalankan | Langkah 1 |
| "SUPABASE_SERVICE_ROLE_KEY belum diisi" saat Tambah Akun | Key rahasia belum ada | Isi di `.env.local`, restart |
| Perawat gagal memulangkan pasien | `0002_fixes.sql` belum dijalankan | Jalankan 0002 |
| Simpan pasien/laporan/operan gagal (kolom atau tabel tidak ditemukan) | `0004` atau `0005` belum dijalankan | Jalankan keduanya berurutan |
| Kepala ruangan gagal menyimpan laporan ("tidak memiliki wewenang") | `0003_admin_reports.sql` belum dijalankan | Jalankan 0003 |

### Cara kerja keamanan
- Hak akses ditegakkan di **database** (Row Level Security), bukan hanya di tampilan.
- Audit trail dicatat oleh **trigger database**. Klien tidak punya izin menulis, mengubah, atau menghapusnya.
- Pasien tidak dapat dihapus, dan pasien yang sudah keluar tidak dapat diubah lagi.
- Laporan hanya dapat diisi untuk pasien yang masih dirawat, pada hari ini atau kemarin (zona waktu WIB).
- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di `src/app/api/admin/users/route.ts` (server).
