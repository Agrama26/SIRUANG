
-- ───────── 1. Pasien ─────────
alter table patients
  add column if not exists kelompok          int,
  add column if not exists rencana_keluar    text,
  add column if not exists keterangan_keluar text;

alter table patients drop constraint if exists patients_kelompok_valid;
alter table patients add constraint patients_kelompok_valid
  check (kelompok is null or kelompok between 1 and 8);

alter table patients drop constraint if exists patients_rencana_valid;
alter table patients add constraint patients_rencana_valid
  check (rencana_keluar is null or rencana_keluar in ('dijemput', 'dropping'));

alter table patients drop constraint if exists patients_jenis_keluar_valid;
alter table patients add constraint patients_jenis_keluar_valid
  check (jenis_keluar is null or jenis_keluar in ('dropping', 'dijemput', 'dipindahkan', 'pulang_paksa', 'meninggal'));

-- masalah_keperawatan: text → text[] (data lama menjadi array berisi satu nilai)
alter table patients drop constraint if exists patients_masalah_valid;
do $$
begin
  if (select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'patients' and column_name = 'masalah_keperawatan') <> 'ARRAY' then
    alter table patients alter column masalah_keperawatan type text[]
      using case when masalah_keperawatan is null then null else array[masalah_keperawatan] end;
  end if;
end $$;
alter table patients add constraint patients_masalah_valid
  check (masalah_keperawatan is null
         or masalah_keperawatan <@ array['pk_rpk', 'halusinasi', 'waham', 'isos', 'hdr', 'dpd', 'rbd']::text[]);

-- ───────── 2. Laporan ─────────
alter table reports
  add column if not exists tanda_vital   text,
  add column if not exists terapi        text,
  add column if not exists tindak_lanjut text;

-- Catatan satu kolom (0004) → kondisi umum & perilaku. Trigger dimatikan sementara agar tidak mengubah updated_at.
alter table reports disable trigger reports_touch;
alter table reports disable trigger reports_audit;
update reports set kondisi = catatan, catatan = null where kondisi is null and catatan is not null;
alter table reports enable trigger reports_touch;
alter table reports enable trigger reports_audit;

-- ───────── 3. Catatan operan & tim dinas ─────────
create table if not exists shift_notes (
  id         uuid primary key default gen_random_uuid(),
  tanggal    date not null,
  shift      shift_type not null,
  tim_dinas  text,
  catatan    text,
  perawat_id uuid not null references profiles (id),   -- pengisi / pengubah terakhir
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  unique (tanggal, shift)
);
create index if not exists shift_notes_tanggal_idx on shift_notes (tanggal);

alter table shift_notes enable row level security;

drop policy if exists shift_notes_read on shift_notes;
drop policy if exists shift_notes_insert on shift_notes;
drop policy if exists shift_notes_update on shift_notes;

create policy shift_notes_read on shift_notes for select using (is_active_user());
-- Hanya hari ini dan kemarin (WIB), sama seperti laporan pasien.
create policy shift_notes_insert on shift_notes for insert
  with check (perawat_id = auth.uid() and is_active_user() and tanggal between today_wib() - 1 and today_wib());
create policy shift_notes_update on shift_notes for update
  using (is_active_user() and tanggal between today_wib() - 1 and today_wib())
  with check (perawat_id = auth.uid());
-- Tidak ada policy DELETE: catatan operan tidak dapat dihapus.

create or replace function shift_notes_lock_keys() returns trigger
language plpgsql as $$
begin
  if new.tanggal <> old.tanggal or new.shift <> old.shift then
    raise exception 'Tanggal dan shift catatan operan tidak dapat diubah';
  end if;
  new.created_at := old.created_at;
  return new;
end $$;

drop trigger if exists shift_notes_lock on shift_notes;
create trigger shift_notes_lock before update on shift_notes
  for each row execute function shift_notes_lock_keys();

drop trigger if exists shift_notes_touch on shift_notes;
create trigger shift_notes_touch before update on shift_notes
  for each row execute function touch_updated();

-- ───────── 4. Trigger audit ─────────
create or replace function audit_patients() returns trigger
language plpgsql as $$
declare
  d_old text; d_new text; a_old text; a_new text; ket text;
begin
  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'pasien', new.id, new.id, new.nama, 'Data pasien', '—',
                        new.no_rekam_medis || ' · DPJP ' || new.dokter
                          || case when new.kelompok is not null then ' · Kelompok ' || new.kelompok else '' end,
                        'menambahkan pasien baru: ' || new.nama);
    return new;
  end if;

  if old.status <> 'sudah_keluar' and new.status = 'sudah_keluar' then
    ket := coalesce(new.jenis_keluar, 'keluar')
           || case when new.tujuan_pindah is not null then ' ke ' || new.tujuan_pindah else '' end
           || case when new.keterangan_keluar is not null then ' — ' || new.keterangan_keluar else '' end;
    perform write_audit('discharge', 'pasien', new.id, new.id, new.nama, 'Status',
                        old.status::text, new.status::text, 'memulangkan pasien ' || new.nama || ' (' || ket || ')');
  elsif old.status <> new.status then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Status',
                        old.status::text, new.status::text, 'memperbarui status pasien ' || new.nama);
  end if;

  if old.rencana_keluar is distinct from new.rencana_keluar and new.status <> 'sudah_keluar' then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Rencana Keluar',
                        old.rencana_keluar, new.rencana_keluar, 'memperbarui rencana pulang pasien ' || new.nama);
  end if;
  if old.kelompok is distinct from new.kelompok then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Kelompok',
                        old.kelompok::text, new.kelompok::text, 'mengubah kelompok pasien ' || new.nama);
  end if;
  if old.masalah_keperawatan is distinct from new.masalah_keperawatan then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Masalah Keperawatan',
                        array_to_string(old.masalah_keperawatan, ','), array_to_string(new.masalah_keperawatan, ','),
                        'memperbarui masalah keperawatan pasien ' || new.nama);
  end if;
  if old.ketergantungan is distinct from new.ketergantungan then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Tingkat Ketergantungan',
                        old.ketergantungan, new.ketergantungan, 'memperbarui tingkat ketergantungan pasien ' || new.nama);
  end if;
  if old.dokter is distinct from new.dokter then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'DPJP',
                        old.dokter, new.dokter, 'mengubah DPJP pasien ' || new.nama);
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
  if old.jaminan is distinct from new.jaminan then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Jaminan',
                        old.jaminan, new.jaminan, 'mengubah jaminan pasien ' || new.nama);
  end if;

  a_old := nullif(concat_ws(', ', old.desa, old.kecamatan, old.kabupaten), '');
  a_new := nullif(concat_ws(', ', new.desa, new.kecamatan, new.kabupaten), '');
  if a_old is distinct from a_new then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Alamat',
                        a_old, a_new, 'mengubah alamat pasien ' || new.nama);
  end if;

  if old.tanggal_masuk is distinct from new.tanggal_masuk then
    d_old := to_char(old.tanggal_masuk at time zone 'Asia/Jakarta', 'YYYY-MM-DD');
    d_new := to_char(new.tanggal_masuk at time zone 'Asia/Jakarta', 'YYYY-MM-DD');
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Tanggal Masuk',
                        d_old, d_new, 'mengubah tanggal masuk RSJ pasien ' || new.nama);
  end if;
  if old.pindahan_dari is distinct from new.pindahan_dari then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Pindahan Dari',
                        old.pindahan_dari, new.pindahan_dari, 'mengubah ruang asal pasien ' || new.nama);
  end if;
  if old.tanggal_pindah is distinct from new.tanggal_pindah then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Tanggal Pindah',
                        to_char(old.tanggal_pindah, 'YYYY-MM-DD'), to_char(new.tanggal_pindah, 'YYYY-MM-DD'),
                        'mengubah tanggal pindah pasien ' || new.nama);
  end if;
  if old.perawat_pj_id is distinct from new.perawat_pj_id then
    perform write_audit('edit', 'pasien', new.id, new.id, new.nama, 'Perawat Penanggung Jawab',
                        old.perawat_pj_id::text, new.perawat_pj_id::text,
                        'mengubah perawat penanggung jawab pasien ' || new.nama);
  end if;
  return new;
end $$;

create or replace function audit_reports() returns trigger
language plpgsql as $$
declare pnama text; sh text;
begin
  select nama into pnama from patients where id = new.patient_id;
  sh := new.shift::text;

  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'laporan', new.id, new.patient_id, pnama,
                        'Laporan shift ' || sh, '—', left(coalesce(new.kondisi, new.catatan, ''), 300),
                        'menambahkan laporan shift ' || sh || ' pasien ' || pnama);
    return new;
  end if;

  if old.kondisi is distinct from new.kondisi then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Kondisi Umum & Perilaku',
                        left(old.kondisi, 300), left(new.kondisi, 300),
                        'memperbarui laporan shift ' || sh || ' pasien ' || pnama);
  end if;
  if old.tanda_vital is distinct from new.tanda_vital then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Tanda Vital',
                        left(old.tanda_vital, 300), left(new.tanda_vital, 300),
                        'memperbarui laporan shift ' || sh || ' pasien ' || pnama);
  end if;
  if old.terapi is distinct from new.terapi then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Terapi / Tindakan',
                        left(old.terapi, 300), left(new.terapi, 300),
                        'memperbarui laporan shift ' || sh || ' pasien ' || pnama);
  end if;
  if old.tindak_lanjut is distinct from new.tindak_lanjut then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Status Administrasi & Tindak Lanjut',
                        left(old.tindak_lanjut, 300), left(new.tindak_lanjut, 300),
                        'memperbarui laporan shift ' || sh || ' pasien ' || pnama);
  end if;
  if old.catatan is distinct from new.catatan then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Catatan Tambahan',
                        left(old.catatan, 300), left(new.catatan, 300),
                        'memperbarui laporan shift ' || sh || ' pasien ' || pnama);
  end if;
  return new;
end $$;

create or replace function audit_shift_notes() returns trigger
language plpgsql as $$
declare ket text;
begin
  ket := 'shift ' || new.shift::text || ' tanggal ' || to_char(new.tanggal, 'YYYY-MM-DD');

  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'operan', new.id, null, null, 'Operan ' || ket, '—',
                        left(coalesce(new.tim_dinas, '') || case when new.catatan is not null then ' | ' || new.catatan else '' end, 300),
                        'mengisi catatan operan ' || ket);
    return new;
  end if;

  if old.tim_dinas is distinct from new.tim_dinas then
    perform write_audit('update', 'operan', new.id, null, null, 'Tim Dinas',
                        left(old.tim_dinas, 300), left(new.tim_dinas, 300), 'memperbarui tim dinas ' || ket);
  end if;
  if old.catatan is distinct from new.catatan then
    perform write_audit('update', 'operan', new.id, null, null, 'Catatan Operan',
                        left(old.catatan, 300), left(new.catatan, 300), 'memperbarui catatan operan ' || ket);
  end if;
  return new;
end $$;

drop trigger if exists shift_notes_audit on shift_notes;
create trigger shift_notes_audit after insert or update on shift_notes
  for each row execute function audit_shift_notes();
