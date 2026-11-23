-- SIRUANG: membuat akun Kepala Ruangan pertama (jalankan SEKALI, manual).
--
-- Akun login dibuat oleh Supabase Auth, sedangkan data profil/role ada di tabel `profiles`.
-- Akun pertama harus dibuat manual karena belum ada admin yang bisa menambahkan akun lewat aplikasi.
--
-- Langkah:
--  1. Supabase Dashboard -> Authentication -> Users -> "Add user" -> "Create new user".
--     Isi email + password, lalu CENTANG "Auto Confirm User".
--  2. Ganti email dan nama di bawah ini, lalu jalankan di SQL Editor.
--  3. Login di aplikasi memakai email dan password dari langkah 1.
--  Akun perawat berikutnya ditambahkan dari aplikasi: Pengaturan Akun -> Tambah Akun.

insert into public.profiles (id, nama, email, role)
select id, 'Ns. Nama Kepala Ruangan, S.Kep', email, 'admin'
from auth.users
where email = 'GANTI-DENGAN-EMAIL-ANDA@contoh.com'
on conflict (id) do update set role = 'admin', aktif = true;

-- Periksa hasilnya (harus ada 1 baris dengan role = admin):
select id, nama, email, role, aktif from public.profiles;
