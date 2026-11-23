-- SIRUANG: perbaikan skema (jalankan SETELAH 0001_init.sql)
--
-- Memperbaiki hal-hal yang ditemukan saat pengujian:
--  1. Perawat tidak bisa memulangkan pasien (WITH CHECK implisit pada policy update).
--  2. Perawat tidak bisa melihat riwayat perubahan pasien, dan tidak bisa mengganti nama sendiri.
--  3. Aturan laporan (hari ini/kemarin, pasien belum keluar) belum dijaga di database.
--  4. Audit trail belum mencatat perubahan jenis kelamin, tanggal masuk, dan nama akun.

-- ───────── Helper ─────────
create or replace function today_wib() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

-- ───────── 1. Pasien: update / discharge ─────────
-- USING menentukan baris mana yang boleh diubah; WITH CHECK menentukan bentuk baris SESUDAH diubah.
-- Pasien yang sudah keluar tidak dapat diubah siapa pun (data riwayat bersifat tetap).
drop policy if exists patients_update on patients;
create policy patients_update on patients for update
  using (status <> 'sudah_keluar' and (is_admin() or perawat_pj_id = auth.uid()))
  with check (is_admin() or perawat_pj_id = auth.uid());

-- Status "sudah_keluar" dan tanggal_keluar harus selalu konsisten (NOT VALID: hanya untuk data baru/diubah).
alter table patients drop constraint if exists patients_keluar_konsisten;
alter table patients add constraint patients_keluar_konsisten
  check ((status = 'sudah_keluar') = (tanggal_keluar is not null)) not valid;

-- ───────── 2. Laporan: dijaga di database ─────────
drop policy if exists reports_insert on reports;
drop policy if exists reports_update on reports;

create policy reports_insert on reports for insert
  with check (
    perawat_id = auth.uid() and is_active_user() and not is_admin()
    and tanggal between today_wib() - 1 and today_wib()
    and exists (select 1 from patients p where p.id = patient_id and p.status <> 'sudah_keluar')
  );

create policy reports_update on reports for update
  using (
    perawat_id = auth.uid() and is_active_user() and not is_admin()
    and tanggal between today_wib() - 1 and today_wib()
    and exists (select 1 from patients p where p.id = patient_id and p.status <> 'sudah_keluar')
  )
  with check (perawat_id = auth.uid());

-- Identitas laporan (pasien, tanggal, shift, penulis) tidak boleh dipindahkan setelah dibuat.
create or replace function reports_lock_keys() returns trigger
language plpgsql as $$
begin
  if new.patient_id <> old.patient_id or new.tanggal <> old.tanggal
     or new.shift <> old.shift or new.perawat_id <> old.perawat_id then
    raise exception 'Pasien, tanggal, shift, dan penulis laporan tidak dapat diubah';
  end if;
  return new;
end $$;

drop trigger if exists reports_lock on reports;
create trigger reports_lock before update on reports
  for each row execute function reports_lock_keys();

-- ───────── 3. Audit trail: pembacaan ─────────
-- Perawat boleh melihat riwayat perubahan yang terkait pasien (untuk tab "Riwayat Perubahan Data").
-- Audit akun pengguna (tanpa pasien) tetap hanya untuk admin.
drop policy if exists audit_read_patient on audit_logs;
create policy audit_read_patient on audit_logs for select
  using (is_active_user() and patient_id is not null);

-- ───────── 4. Profil ─────────
-- Pengguna boleh mengubah profilnya sendiri, tetapi tidak role/status (dicek lewat WITH CHECK).
drop policy if exists profiles_self_update on profiles;
create policy profiles_self_update on profiles for update
  using (id = auth.uid() and aktif)
  with check (id = auth.uid() and role = my_role() and aktif);

-- Klien hanya boleh mengubah kolom ini. Email dan id tidak dapat diubah dari klien.
revoke update on profiles from anon, authenticated;
grant update (nama, role, aktif) on profiles to authenticated;

-- Pengunjung tanpa login tidak punya akses apa pun.
revoke all on all tables in schema public from anon;

-- ───────── 5. Trigger audit: tambahan field ─────────
create or replace function audit_patients() returns trigger
language plpgsql as $$
declare
  d_old text; d_new text;
begin
  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'pasien', new.id, new.id, new.nama, 'Data pasien', '—',
                        new.diagnosis || ' · ' || new.kamar, 'menambahkan pasien baru: ' || new.nama);
    return new;
  end if;

  if old.status <> 'sudah_keluar' and new.status = 'sudah_keluar' then
    perform write_audit('discharge', 'pasien', new.id, new.id, new.nama, 'Status',
                        old.status::text, new.status::text, 'memulangkan pasien ' || new.nama);
  elsif old.status <> new.status then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Status',
                        old.status::text, new.status::text, 'memperbarui status pasien ' || new.nama);
  end if;

  if old.diagnosis is distinct from new.diagnosis then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Diagnosis',
                        old.diagnosis, new.diagnosis, 'memperbarui diagnosis pasien ' || new.nama);
  end if;
  if old.dokter is distinct from new.dokter then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Dokter Penanggung Jawab',
                        old.dokter, new.dokter, 'mengubah dokter penanggung jawab pasien ' || new.nama);
  end if;
  if old.kamar is distinct from new.kamar then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Kamar / Tempat Tidur',
                        old.kamar, new.kamar, 'mengubah kamar / tempat tidur pasien ' || new.nama);
  end if;
  if old.nama is distinct from new.nama then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Nama',
                        old.nama, new.nama, 'mengubah nama pasien ' || old.nama);
  end if;
  if old.no_rekam_medis is distinct from new.no_rekam_medis then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'No. Rekam Medis',
                        old.no_rekam_medis, new.no_rekam_medis, 'mengubah no. rekam medis pasien ' || new.nama);
  end if;
  if old.umur is distinct from new.umur then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Umur',
                        old.umur::text, new.umur::text, 'mengubah umur pasien ' || new.nama);
  end if;
  if old.jenis_kelamin is distinct from new.jenis_kelamin then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Jenis Kelamin',
                        old.jenis_kelamin::text, new.jenis_kelamin::text, 'mengubah jenis kelamin pasien ' || new.nama);
  end if;
  if old.tanggal_masuk is distinct from new.tanggal_masuk then
    d_old := to_char(old.tanggal_masuk at time zone 'Asia/Jakarta', 'YYYY-MM-DD');
    d_new := to_char(new.tanggal_masuk at time zone 'Asia/Jakarta', 'YYYY-MM-DD');
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Tanggal Masuk',
                        d_old, d_new, 'mengubah tanggal masuk pasien ' || new.nama);
  end if;
  if old.perawat_pj_id is distinct from new.perawat_pj_id then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Perawat Penanggung Jawab',
                        old.perawat_pj_id::text, new.perawat_pj_id::text,
                        'mengubah perawat penanggung jawab pasien ' || new.nama);
  end if;
  return new;
end $$;

create or replace function audit_profiles() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'pengguna', new.id, null, null, 'Akun pengguna', '—',
                        new.role::text || ' · ' || new.email, 'menambahkan akun pengguna: ' || new.nama);
    return new;
  end if;
  if old.nama is distinct from new.nama then
    perform write_audit('edit', 'pengguna', new.id, null, null, 'Nama', old.nama, new.nama,
                        'mengubah nama akun ' || old.nama);
  end if;
  if old.role is distinct from new.role then
    perform write_audit('edit', 'pengguna', new.id, null, null, 'Role', old.role::text, new.role::text,
                        'mengubah role akun ' || new.nama);
  end if;
  if old.aktif is distinct from new.aktif then
    perform write_audit('edit', 'pengguna', new.id, null, null, 'Status Akun',
                        case when old.aktif then 'Aktif' else 'Nonaktif' end,
                        case when new.aktif then 'Aktif' else 'Nonaktif' end,
                        'mengubah status akun ' || new.nama);
  end if;
  return new;
end $$;
