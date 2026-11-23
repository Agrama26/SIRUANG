-- SIRUANG: skema awal (PostgreSQL / Supabase)
-- Catatan: aplikasi saat ini berjalan dengan data dummy (localStorage).
-- Skema ini disiapkan untuk migrasi ke Supabase Auth + PostgreSQL.

create extension if not exists "pgcrypto";

-- ───────── Tipe ─────────
create type user_role      as enum ('admin', 'perawat');
create type patient_status as enum ('dirawat', 'persiapan_keluar', 'sudah_keluar');
create type shift_type     as enum ('pagi', 'siang', 'malam');
create type audit_action   as enum ('tambah', 'edit', 'update', 'discharge');

-- ───────── Tabel ─────────
create table profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nama       text not null,
  email      text not null unique,
  role       user_role not null default 'perawat',
  aktif      boolean not null default true,
  created_at timestamptz not null default now()
);

create table patients (
  id              uuid primary key default gen_random_uuid(),
  no_rekam_medis  text not null unique,
  nama            text not null,
  jenis_kelamin   char(1) not null check (jenis_kelamin in ('L', 'P')),
  umur            int  not null check (umur between 0 and 120),
  tanggal_masuk   timestamptz not null,
  tanggal_keluar  timestamptz,
  diagnosis       text not null,
  dokter          text not null,
  kamar           text not null,
  status          patient_status not null default 'dirawat',
  perawat_pj_id   uuid references profiles (id),
  created_by      uuid not null references profiles (id) default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_by      uuid references profiles (id),
  updated_at      timestamptz
);
create index on patients (status);

create table reports (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid not null references patients (id),
  tanggal      date not null,
  shift        shift_type not null,
  kondisi      text not null,
  keluhan      text not null,
  tindakan     text not null,
  perkembangan text not null,
  catatan      text,
  perawat_id   uuid not null references profiles (id) default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz,
  unique (patient_id, tanggal, shift)          -- satu catatan per shift
);
create index on reports (tanggal);

create table audit_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles (id),
  user_nama     text not null,
  user_role     user_role not null,
  aksi          audit_action not null,
  entitas       text not null,
  entitas_id    uuid not null,
  patient_id    uuid references patients (id),
  patient_nama  text,
  field         text,
  nilai_sebelum text,
  nilai_sesudah text,
  deskripsi     text not null,
  waktu         timestamptz not null default now()
);
create index on audit_logs (waktu desc);
create index on audit_logs (user_id);
create index on audit_logs (patient_id);

-- ───────── Helper role ─────────
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and aktif);
$$;

create or replace function is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and aktif);
$$;

-- ───────── Row Level Security ─────────
alter table profiles   enable row level security;
alter table patients   enable row level security;
alter table reports    enable row level security;
alter table audit_logs enable row level security;

-- profiles: semua pengguna aktif dapat membaca; hanya admin yang mengelola
create policy profiles_read   on profiles for select using (is_active_user());
create policy profiles_admin  on profiles for all    using (is_admin()) with check (is_admin());

-- patients: baca untuk semua pengguna aktif. TIDAK ADA policy DELETE (pasien tidak pernah dihapus).
create policy patients_read   on patients for select using (is_active_user());
create policy patients_insert on patients for insert with check (is_active_user());
create policy patients_update on patients for update
  using (is_admin() or (perawat_pj_id = auth.uid() and status <> 'sudah_keluar'));

-- reports: perawat menulis laporan; perubahan hanya oleh penulisnya. Tanpa DELETE.
create policy reports_read   on reports for select using (is_active_user());
create policy reports_insert on reports for insert
  with check (perawat_id = auth.uid() and not is_admin());
create policy reports_update on reports for update
  using (perawat_id = auth.uid() and not is_admin());

-- audit_logs: hanya admin yang boleh membaca. Perawat hanya dapat melihat lewat trigger.
-- TIDAK ADA policy INSERT/UPDATE/DELETE untuk klien: pencatatan hanya lewat trigger.
create policy audit_read_admin on audit_logs for select using (is_admin());

-- Cabut hak langsung agar audit log benar-benar append-only dari sisi aplikasi.
revoke insert, update, delete, truncate on audit_logs from anon, authenticated;

-- ───────── Trigger: timestamp otomatis ─────────
create or replace function touch_updated() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_table_name = 'patients' then new.updated_by := auth.uid(); end if;
  return new;
end $$;

create trigger patients_touch before update on patients
  for each row execute function touch_updated();
create trigger reports_touch  before update on reports
  for each row execute function touch_updated();

-- ───────── Trigger: audit trail otomatis ─────────
create or replace function write_audit(
  p_aksi audit_action, p_entitas text, p_entitas_id uuid,
  p_patient_id uuid, p_patient_nama text,
  p_field text, p_before text, p_after text, p_desc text
) returns void
language plpgsql security definer set search_path = public as $$
declare actor profiles%rowtype;
begin
  select * into actor from profiles where id = auth.uid();
  if actor.id is null then return; end if;
  insert into audit_logs (user_id, user_nama, user_role, aksi, entitas, entitas_id,
                          patient_id, patient_nama, field, nilai_sebelum, nilai_sesudah, deskripsi)
  values (actor.id, actor.nama, actor.role, p_aksi, p_entitas, p_entitas_id,
          p_patient_id, p_patient_nama, p_field, p_before, p_after, p_desc);
end $$;

create or replace function audit_patients() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'pasien', new.id, new.id, new.nama, 'Data pasien', '—',
                        new.diagnosis || ' · ' || new.kamar, 'menambahkan pasien baru: ' || new.nama);
    return new;
  end if;

  -- Discharge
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
  if old.perawat_pj_id is distinct from new.perawat_pj_id then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Perawat Penanggung Jawab',
                        old.perawat_pj_id::text, new.perawat_pj_id::text, 'mengubah perawat penanggung jawab pasien ' || new.nama);
  end if;
  return new;
end $$;

create trigger patients_audit after insert or update on patients
  for each row execute function audit_patients();

create or replace function audit_reports() returns trigger
language plpgsql as $$
declare pnama text;
begin
  select nama into pnama from patients where id = new.patient_id;

  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'laporan', new.id, new.patient_id, pnama,
                        'Laporan shift ' || new.shift, '—', new.kondisi,
                        'menambahkan laporan shift ' || new.shift || ' pasien ' || pnama);
    return new;
  end if;

  if old.kondisi is distinct from new.kondisi then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Kondisi',
                        old.kondisi, new.kondisi, 'memperbarui laporan shift ' || new.shift || ' pasien ' || pnama);
  end if;
  if old.keluhan is distinct from new.keluhan then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Keluhan',
                        old.keluhan, new.keluhan, 'memperbarui laporan shift ' || new.shift || ' pasien ' || pnama);
  end if;
  if old.tindakan is distinct from new.tindakan then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Tindakan',
                        old.tindakan, new.tindakan, 'memperbarui laporan shift ' || new.shift || ' pasien ' || pnama);
  end if;
  if old.perkembangan is distinct from new.perkembangan then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Perkembangan',
                        old.perkembangan, new.perkembangan, 'memperbarui laporan shift ' || new.shift || ' pasien ' || pnama);
  end if;
  if old.catatan is distinct from new.catatan then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Catatan',
                        old.catatan, new.catatan, 'memperbarui laporan shift ' || new.shift || ' pasien ' || pnama);
  end if;
  return new;
end $$;

create trigger reports_audit after insert or update on reports
  for each row execute function audit_reports();

-- Pengelolaan akun oleh admin juga dicatat
create or replace function audit_profiles() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'pengguna', new.id, null, null, 'Akun pengguna', '—',
                        new.role::text || ' · ' || new.email, 'menambahkan akun pengguna: ' || new.nama);
    return new;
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

create trigger profiles_audit after insert or update on profiles
  for each row execute function audit_profiles();
