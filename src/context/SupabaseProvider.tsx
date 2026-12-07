"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { parseISO } from "date-fns";
import type { AuditLog, DailyReport, Patient, Role, ShiftNote, User } from "@/types";
import { DataContext, type DataContextValue, type LoginResult } from "./data-context";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage, dbError, friendlyError } from "@/lib/supabase/errors";
import {
  mapAudit,
  mapPatient,
  mapProfile,
  mapReport,
  mapShiftNote,
  type AuditRow,
  type PatientRow,
  type ProfileRow,
  type ReportRow,
  type ShiftNoteRow,
} from "@/lib/supabase/mappers";
import { diffObjects } from "@/lib/audit";
import { canManagePatient, canWriteReport, canWriteShiftNote } from "@/lib/permissions";
import type { DischargeInput } from "@/lib/validations/discharge";
import type { PatientInput } from "@/lib/validations/patient";
import { REPORT_COLUMN, REPORT_KEYS, reportValues, type ReportInput, type ShiftNoteInput } from "@/lib/validations/report";
import type { UserInput } from "@/lib/validations/user";
import { inputToRec, nullIfBlank, PATIENT_COLUMN, PATIENT_KEYS, patientToRec, recToColumn, splitMasalah, type Rec } from "@/lib/patient-fields";
import { combineDate } from "@/lib/utils";

/**
 * Penyedia data MODE SUPABASE.
 * - Login lewat Supabase Auth; data dibaca/ditulis ke PostgreSQL.
 * - Hak akses ditegakkan oleh RLS di database; pengecekan di sini hanya untuk pesan yang ramah.
 * - Audit trail TIDAK ditulis dari sini: dicatat oleh trigger database agar tidak bisa dilewati.
 */

interface Snapshot {
  users: User[];
  patients: Patient[];
  reports: DailyReport[];
  shiftNotes: ShiftNote[];
  auditLogs: AuditLog[];
}

const EMPTY: Snapshot = { users: [], patients: [], reports: [], shiftNotes: [], auditLogs: [] };
type Client = ReturnType<typeof createClient>;

const PAGE = 1000;
const REFRESH_MS = 60_000;

const NOT_ALLOWED = "Anda tidak memiliki wewenang untuk tindakan ini, atau data sudah berubah. Muat ulang halaman.";


/** Ambil seluruh baris tabel (PostgREST membatasi 1000 baris per permintaan). */
async function fetchAll<T>(sb: Client, table: string, orderBy: string, ascending: boolean): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 50_000; from += PAGE) {
    const { data, error } = await sb
      .from(table)
      .select("*")
      .order(orderBy, { ascending })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw dbError(error);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

const errText = (e: unknown) =>
  e instanceof Error ? e.message : friendlyError((e ?? {}) as { message?: string; code?: string });

export function SupabaseDataProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [db, setDb] = useState<Snapshot>(EMPTY);
  const [me, setMe] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const dbRef = useRef<Snapshot>(EMPTY);
  const meRef = useRef<User | null>(null);

  const clearAll = useCallback(() => {
    meRef.current = null;
    dbRef.current = EMPTY;
    setMe(null);
    setDb(EMPTY);
  }, []);

  const requireMe = (): User => {
    if (!meRef.current) throw new Error("Sesi berakhir. Silakan masuk kembali.");
    return meRef.current;
  };

  /** Muat ulang seluruh data dari database. Pengguna hanya menerima baris yang diizinkan RLS. */
  const loadData = useCallback(async () => {
    const [profiles, patientRows, reportRows, noteRows, auditRows] = await Promise.all([
      fetchAll<ProfileRow>(supabase, "profiles", "created_at", true),
      fetchAll<PatientRow>(supabase, "patients", "tanggal_masuk", false),
      fetchAll<ReportRow>(supabase, "reports", "tanggal", false),
      fetchAll<ShiftNoteRow>(supabase, "shift_notes", "tanggal", false),
      fetchAll<AuditRow>(supabase, "audit_logs", "waktu", false),
    ]);

    const users = profiles.map(mapProfile);
    const current = meRef.current;
    if (current) {
      const mine = users.find((u) => u.id === current.id);
      if (!mine || !mine.aktif) {
        // Akun dinonaktifkan saat sedang login.
        clearAll();
        await supabase.auth.signOut();
        return;
      }
      if (JSON.stringify(mine) !== JSON.stringify(current)) {
        meRef.current = mine;
        setMe(mine);
      }
    }

    const nameOf = (id: string) => users.find((u) => u.id === id)?.nama;
    const next: Snapshot = {
      users,
      patients: patientRows.map(mapPatient),
      reports: reportRows.map(mapReport),
      shiftNotes: noteRows.map(mapShiftNote),
      auditLogs: auditRows.map((r) => mapAudit(r, nameOf)),
    };
    dbRef.current = next;
    setDb(next);
  }, [supabase, clearAll]);

  /** Setelah login: pastikan profil ada & aktif, lalu muat data. */
  const establish = useCallback(
    async (userId: string): Promise<LoginResult> => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (error) return { ok: false, error: friendlyError(error) };
      if (!data || !(data as ProfileRow).aktif) {
        await supabase.auth.signOut();
        return {
          ok: false,
          error:
            "Akun ini belum terdaftar di aplikasi atau sudah dinonaktifkan. Jika ini akun pertama, jalankan supabase/seed_admin.sql; jika bukan, hubungi kepala ruangan.",
        };
      }
      meRef.current = mapProfile(data as ProfileRow);
      try {
        await loadData();
      } catch (e) {
        clearAll();
        await supabase.auth.signOut();
        return { ok: false, error: errText(e) };
      }
      if (!meRef.current) return { ok: false, error: "Akun dinonaktifkan. Hubungi kepala ruangan." };
      setMe(meRef.current);
      return { ok: true };
    },
    [supabase, loadData, clearAll]
  );

  /* Pulihkan sesi saat halaman dibuka */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) await establish(data.session.user.id);
      } catch {
        /* tetap dalam keadaan keluar; pengguna dapat login ulang */
      } finally {
        if (alive) setReady(true);
      }
    })();

    // Hanya tangani SIGNED_OUT (mis. token kedaluwarsa); memanggil Supabase di dalam listener dapat menyebabkan deadlock.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") clearAll();
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase, establish, clearAll]);

  /* Sinkronisasi dengan perubahan dari pengguna lain: saat tab kembali aktif dan tiap 60 detik */
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible" && meRef.current) loadData().catch(() => {});
    };
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      clearInterval(timer);
    };
  }, [loadData]);

  /* ---------- Auth ---------- */
  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.user) return { ok: false, error: authErrorMessage(error ?? {}) };
      return establish(data.user.id);
    },
    [supabase, establish]
  );

  const logout = useCallback(async () => {
    clearAll();
    await supabase.auth.signOut();
  }, [supabase, clearAll]);

  /* ---------- Pasien ---------- */
  const addPatient = useCallback(
    async (input: PatientInput): Promise<Patient> => {
      const actor = requireMe();
      const { data, error } = await supabase
        .from("patients")
        .insert({
          no_rekam_medis: input.noRekamMedis.trim(),
          nama: input.nama.trim(),
          umur: input.umur,
          desa: nullIfBlank(input.desa?.trim()),
          kecamatan: nullIfBlank(input.kecamatan?.trim()),
          kabupaten: nullIfBlank(input.kabupaten?.trim()),
          dokter: input.dokter.trim(),
          jaminan: nullIfBlank(input.jaminan?.trim()),
          kelompok: input.kelompok ? Number(input.kelompok) : null,
          tanggal_masuk: combineDate(input.tanggalMasuk),
          pindahan_dari: nullIfBlank(input.pindahanDari?.trim()),
          tanggal_pindah: input.pindahanDari?.trim() ? nullIfBlank(input.tanggalPindah) : null,
          masalah_keperawatan: splitMasalah(inputToRec(input).masalahKeperawatan as string) ?? null,
          ketergantungan: nullIfBlank(input.ketergantungan),
          status: input.status === "sudah_keluar" ? "dirawat" : input.status,
          rencana_keluar: input.status === "persiapan_keluar" ? nullIfBlank(input.rencanaKeluar) : null,
          perawat_pj_id: actor.role === "perawat" ? actor.id : input.perawatPJId || null,
        })
        .select()
        .single();
      if (error) throw dbError(error, "patients");
      await loadData();
      return mapPatient(data as PatientRow);
    },
    [supabase, loadData]
  );

  const updatePatient = useCallback(
    async (id: string, input: PatientInput): Promise<number> => {
      const actor = requireMe();
      const patient = dbRef.current.patients.find((p) => p.id === id);
      if (!patient) throw new Error("Data pasien tidak ditemukan.");
      if (!canManagePatient(actor, patient)) {
        throw new Error("Anda tidak memiliki wewenang mengubah data pasien ini.");
      }

      const before: Rec = patientToRec(patient);
      const after: Rec = {
        ...inputToRec(input),
        status: input.status === "sudah_keluar" ? patient.status : input.status,
        perawatPJId: actor.role === "admin" ? (input.perawatPJId ?? "") : (patient.perawatPJId ?? ""),
      };

      const changes = diffObjects(before, after, PATIENT_KEYS);
      if (changes.length === 0) return 0;

      const patch: Record<string, unknown> = {};
      for (const c of changes) {
        const column = PATIENT_COLUMN[c.field];
        if (c.field === "tanggalMasuk") {
          patch[column] = combineDate(after.tanggalMasuk as string, parseISO(patient.tanggalMasuk));
        } else {
          patch[column] = recToColumn(c.field, after);
        }
      }
      // Ruang asal dikosongkan → tanggal pindah ikut dikosongkan.
      if (after.pindahanDari === "" && patient.tanggalPindah) patch[PATIENT_COLUMN.tanggalPindah] = null;
      // Status kembali ke "dirawat" → rencana pulang dikosongkan.
      if (after.status !== "persiapan_keluar" && patient.rencanaKeluar) patch[PATIENT_COLUMN.rencanaKeluar] = null;

      const { data, error } = await supabase.from("patients").update(patch).eq("id", id).select();
      if (error) throw dbError(error, "patients");
      if (!data || data.length === 0) throw new Error(NOT_ALLOWED);
      await loadData();
      return changes.length;
    },
    [supabase, loadData]
  );

  /** Discharge: data TIDAK dihapus, hanya status + tanggal + keterangan keluar. */
  const dischargePatient = useCallback(
    async (id: string, input: DischargeInput): Promise<void> => {
      const actor = requireMe();
      const patient = dbRef.current.patients.find((p) => p.id === id);
      if (!patient) throw new Error("Data pasien tidak ditemukan.");
      if (!canManagePatient(actor, patient)) {
        throw new Error("Anda tidak memiliki wewenang memulangkan pasien ini.");
      }
      const { data, error } = await supabase
        .from("patients")
        .update({
          status: "sudah_keluar",
          tanggal_keluar: combineDate(input.tanggalKeluar),
          jenis_keluar: input.jenisKeluar,
          tujuan_pindah: input.jenisKeluar === "dipindahkan" ? (input.tujuanPindah?.trim() ?? null) : null,
          keterangan_keluar: input.keterangan?.trim() || null,
          rencana_keluar: null,
        })
        .eq("id", id)
        .neq("status", "sudah_keluar")
        .select();
      if (error) throw dbError(error, "patients");
      if (!data || data.length === 0) throw new Error(NOT_ALLOWED);
      await loadData();
    },
    [supabase, loadData]
  );

  /* ---------- Laporan ---------- */
  const saveReport = useCallback(
    async (input: ReportInput): Promise<DailyReport> => {
      const actor = requireMe();
      const patient = dbRef.current.patients.find((p) => p.id === input.patientId);
      if (!patient) throw new Error("Data pasien tidak ditemukan.");
      const existing = dbRef.current.reports.find(
        (r) => r.patientId === input.patientId && r.tanggal === input.tanggal && r.shift === input.shift
      );
      if (!canWriteReport(actor, patient, input.tanggal, existing)) {
        throw new Error("Anda tidak dapat mengisi atau mengubah laporan ini.");
      }
      const values = reportValues(input);

      if (existing) {
        const changes = diffObjects(existing as unknown as Rec, values as unknown as Rec, [...REPORT_KEYS]);
        if (changes.length === 0) return existing;
        const patch: Record<string, unknown> = {};
        for (const c of changes) {
          const k = c.field as keyof typeof values;
          patch[REPORT_COLUMN[k]] = values[k] === "" ? null : values[k];
        }
        const { data, error } = await supabase.from("reports").update(patch).eq("id", existing.id).select();
        if (error) throw dbError(error, "reports");
        if (!data || data.length === 0) throw new Error(NOT_ALLOWED);
        await loadData();
        return dbRef.current.reports.find((r) => r.id === existing.id) ?? mapReport(data[0] as ReportRow);
      }

      const { data, error } = await supabase
        .from("reports")
        .insert({
          patient_id: patient.id,
          tanggal: input.tanggal,
          shift: input.shift,
          kondisi: values.kondisi,
          tanda_vital: values.tandaVital || null,
          terapi: values.terapi || null,
          tindak_lanjut: values.tindakLanjut || null,
          catatan: values.catatan || null,
          perawat_id: actor.id,
        })
        .select()
        .single();
      if (error) {
        // Laporan shift ini sudah dibuat orang lain: segarkan tampilan agar laporan itu terlihat.
        if (error.code === "23505") await loadData().catch(() => {});
        throw dbError(error, "reports");
      }
      await loadData();
      return mapReport(data as ReportRow);
    },
    [supabase, loadData]
  );

  /* ---------- Catatan operan & tim dinas ---------- */
  const saveShiftNote = useCallback(
    async (input: ShiftNoteInput): Promise<ShiftNote> => {
      const actor = requireMe();
      if (!canWriteShiftNote(actor, input.tanggal)) throw new Error("Catatan operan hanya dapat diisi untuk hari ini dan kemarin.");
      const existing = dbRef.current.shiftNotes.find((n) => n.tanggal === input.tanggal && n.shift === input.shift);
      const values = { timDinas: (input.timDinas ?? "").trim(), catatan: (input.catatan ?? "").trim() };

      if (existing) {
        const changes = diffObjects(existing as unknown as Rec, values as unknown as Rec, ["timDinas", "catatan"]);
        if (changes.length === 0) return existing;
        const { data, error } = await supabase
          .from("shift_notes")
          .update({ tim_dinas: values.timDinas || null, catatan: values.catatan || null, perawat_id: actor.id })
          .eq("id", existing.id)
          .select();
        if (error) throw dbError(error, "shift_notes");
        if (!data || data.length === 0) throw new Error(NOT_ALLOWED);
        await loadData();
        return dbRef.current.shiftNotes.find((n) => n.id === existing.id) ?? mapShiftNote(data[0] as ShiftNoteRow);
      }

      if (!values.timDinas && !values.catatan) throw new Error("Isi tim dinas atau catatan operan terlebih dahulu.");
      const { data, error } = await supabase
        .from("shift_notes")
        .insert({
          tanggal: input.tanggal,
          shift: input.shift,
          tim_dinas: values.timDinas || null,
          catatan: values.catatan || null,
          perawat_id: actor.id,
        })
        .select()
        .single();
      if (error) {
        // Sudah diisi orang lain: segarkan agar catatan itu terlihat dan dapat dilengkapi.
        if (error.code === "23505") await loadData().catch(() => {});
        throw dbError(error, "shift_notes");
      }
      await loadData();
      return mapShiftNote(data as ShiftNoteRow);
    },
    [supabase, loadData]
  );

  /* ---------- Pengguna ---------- */
  const addUser = useCallback(
    async (input: UserInput & { password: string }): Promise<void> => {
      const actor = requireMe();
      if (actor.role !== "admin") throw new Error("Hanya kepala ruangan yang dapat menambah akun.");
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("Sesi berakhir. Silakan masuk kembali.");

      // Pembuatan akun login butuh service role key, sehingga dilakukan di server (route handler).
      let res: Response;
      try {
        res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
          body: JSON.stringify(input),
        });
      } catch {
        throw new Error("Tidak dapat menghubungi server aplikasi.");
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Gagal membuat akun.");
      await loadData();
    },
    [supabase, loadData]
  );

  const updateUser = useCallback(
    async (id: string, patch: { nama?: string; role?: Role; aktif?: boolean }): Promise<number> => {
      const actor = requireMe();
      const target = dbRef.current.users.find((u) => u.id === id);
      if (!target) throw new Error("Akun tidak ditemukan.");
      const isSelf = actor.id === id;
      if (!isSelf && actor.role !== "admin") throw new Error("Anda tidak memiliki wewenang mengubah akun ini.");
      if (isSelf && ((patch.role !== undefined && patch.role !== target.role) || (patch.aktif !== undefined && patch.aktif !== target.aktif))) {
        throw new Error("Anda tidak dapat mengubah role atau status akun Anda sendiri.");
      }

      const update: Record<string, unknown> = {};
      const nama = patch.nama?.trim();
      if (nama !== undefined && nama !== target.nama) update.nama = nama;
      if (patch.role !== undefined && patch.role !== target.role) update.role = patch.role;
      if (patch.aktif !== undefined && patch.aktif !== target.aktif) update.aktif = patch.aktif;
      const count = Object.keys(update).length;
      if (count === 0) return 0;

      const { data, error } = await supabase.from("profiles").update(update).eq("id", id).select();
      if (error) throw dbError(error, "profiles");
      if (!data || data.length === 0) throw new Error(NOT_ALLOWED);
      await loadData();
      return count;
    },
    [supabase, loadData]
  );

  const changePassword = useCallback(
    async (current: string, next: string): Promise<void> => {
      const actor = requireMe();
      // Verifikasi password saat ini dengan login ulang.
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: actor.email, password: current });
      if (verifyError) throw new Error("Password saat ini tidak sesuai.");
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw new Error(/different from the old/i.test(error.message) ? "Password baru harus berbeda dari yang lama." : authErrorMessage(error));
    },
    [supabase]
  );

  const value = useMemo<DataContextValue>(
    () => ({
      ready,
      currentUser: me,
      users: db.users,
      patients: db.patients,
      reports: db.reports,
      shiftNotes: db.shiftNotes,
      auditLogs: db.auditLogs,
      login,
      logout,
      addPatient,
      updatePatient,
      dischargePatient,
      saveReport,
      saveShiftNote,
      addUser,
      updateUser,
      changePassword,
    }),
    [ready, me, db, login, logout, addPatient, updatePatient, dischargePatient, saveReport, saveShiftNote, addUser, updateUser, changePassword]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
