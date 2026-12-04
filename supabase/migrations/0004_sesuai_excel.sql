-- SIRUANG: menyesuaikan data dengan Excel "Rekapitulasi Pasien" dan "Laporan Rawatan" Ruang Jeumpa.
-- Jalankan SETELAH 0001, 0002, dan 0003. Aman dijalankan ulang.
--
-- Perubahan:
--  1. Pasien: tambah alamat (desa/kecamatan/kab-kota), jaminan, pindahan dari ruang + tanggal pindah,
--     jenis keluar (dropping/dijemput/dipindahkan/meninggal) + ruang tujuan, masalah keperawatan,
--     tingkat ketergantungan. Kolom lama (jenis_kelamin, diagnosis, kamar) tidak dihapus, hanya boleh kosong.
--  2. Laporan: satu catatan bebas per shift (kolom catatan). Kolom lama (kondisi, dst.) boleh kosong.
--  3. Laporan boleh diisi pada hari pasien keluar (pasien yang keluar hari itu masih tampil di lembar laporan).
--  4. Trigger audit disesuaikan dengan kolom baru.

-- ───────── 1. Pasien ─────────
alter table patients
  add column if not exists desa                text,
  add column if not exists kecamatan           text,
  add column if not exists kabupaten           text,
  add column if not exists jaminan             text,
  add column if not exists pindahan_dari       text,
  add column if not exists tanggal_pindah      date,
  add column if not exists jenis_keluar        text,
  add column if not exists tujuan_pindah       text,
  add column if not exists masalah_keperawatan text,
  add column if not exists ketergantungan      text;

alter table patients drop constraint if exists patients_jenis_keluar_valid;
alter table patients add constraint patients_jenis_keluar_valid
  check (jenis_keluar is null or jenis_keluar in ('dropping', 'dijemput', 'dipindahkan', 'meninggal'));

alter table patients drop constraint if exists patients_masalah_valid;
alter table patients add constraint patients_masalah_valid
  check (masalah_keperawatan is null or masalah_keperawatan in ('pk_rpk', 'halusinasi', 'waham', 'isos', 'hdr', 'dpd', 'rbd'));

alter table patients drop constraint if exists patients_ketergantungan_valid;
alter table patients add constraint patients_ketergantungan_valid
  check (ketergantungan is null or ketergantungan in ('total', 'parsial', 'mandiri'));

-- Pasien yang keluar wajib punya keterangan keluar (NOT VALID: data lama tidak dicek ulang).
alter table patients drop constraint if exists patients_keluar_ada_jenis;
alter table patients add constraint patients_keluar_ada_jenis
  check (status <> 'sudah_keluar' or jenis_keluar is not null) not valid;

-- Kolom lama tidak lagi diisi oleh aplikasi.
alter table patients alter column jenis_kelamin drop not null;
alter table patients alter column diagnosis     drop not null;
alter table patients alter column kamar         drop not null;

-- ───────── 2. Laporan: satu catatan bebas per shift ─────────
alter table reports alter column kondisi      drop not null;
alter table reports alter column keluhan      drop not null;
alter table reports alter column tindakan     drop not null;
alter table reports alter column perkembangan drop not null;

-- ───────── 3. Laporan pada hari pasien keluar ─────────
drop policy if exists reports_insert on reports;
drop policy if exists reports_update on reports;

create policy reports_insert on reports for insert
  with check (
    perawat_id = auth.uid() and is_active_user()
    and tanggal between today_wib() - 1 and today_wib()
    and exists (
      select 1 from patients p
      where p.id = patient_id
        and (p.status <> 'sudah_keluar'
             or (p.tanggal_keluar at time zone 'Asia/Jakarta')::date >= tanggal)
    )
  );

create policy reports_update on reports for update
  using (
    perawat_id = auth.uid() and is_active_user()
    and tanggal between today_wib() - 1 and today_wib()
    and exists (
      select 1 from patients p
      where p.id = patient_id
        and (p.status <> 'sudah_keluar'
             or (p.tanggal_keluar at time zone 'Asia/Jakarta')::date >= tanggal)
    )
  )
  with check (perawat_id = auth.uid());

-- ───────── 4. Trigger audit ─────────
create or replace function audit_patients() returns trigger
language plpgsql as $$
declare
  d_old text; d_new text; a_old text; a_new text; ket text;
begin
  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'pasien', new.id, new.id, new.nama, 'Data pasien', '—',
                        new.no_rekam_medis || ' · DPJP ' || new.dokter, 'menambahkan pasien baru: ' || new.nama);
    return new;
  end if;

  if old.status <> 'sudah_keluar' and new.status = 'sudah_keluar' then
    ket := coalesce(new.jenis_keluar, 'keluar')
           || case when new.tujuan_pindah is not null then ' ke ' || new.tujuan_pindah else '' end;
    perform write_audit('discharge', 'pasien', new.id, new.id, new.nama, 'Status',
                        old.status::text, new.status::text, 'memulangkan pasien ' || new.nama || ' (' || ket || ')');
  elsif old.status <> new.status then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Status',
                        old.status::text, new.status::text, 'memperbarui status pasien ' || new.nama);
  end if;

  if old.masalah_keperawatan is distinct from new.masalah_keperawatan then
    perform write_audit('update', 'pasien', new.id, new.id, new.nama, 'Masalah Keperawatan',
                        old.masalah_keperawatan, new.masalah_keperawatan, 'memperbarui masalah keperawatan pasien ' || new.nama);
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
declare pnama text;
begin
  select nama into pnama from patients where id = new.patient_id;

  if tg_op = 'INSERT' then
    perform write_audit('tambah', 'laporan', new.id, new.patient_id, pnama,
                        'Laporan shift ' || new.shift, '—', left(coalesce(new.catatan, ''), 300),
                        'menambahkan laporan shift ' || new.shift || ' pasien ' || pnama);
    return new;
  end if;

  if old.catatan is distinct from new.catatan then
    perform write_audit('update', 'laporan', new.id, new.patient_id, pnama, 'Catatan',
                        left(old.catatan, 300), left(new.catatan, 300),
                        'memperbarui laporan shift ' || new.shift || ' pasien ' || pnama);
  end if;
  return new;
end $$;
