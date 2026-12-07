"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { parseISO } from "date-fns";
import { DataContext, type DataContextValue, type LoginResult } from "./data-context";
import type { DailyReport, Patient, Role, ShiftNote, User } from "@/types";
import type { DB } from "@/types/db";
import { buildSeed } from "@/data/dummy";
import { DEMO_PASSWORD } from "@/lib/constants";
import { aksiUntukField, buildLog, diffObjects, FIELD_LABEL, formatNilai } from "@/lib/audit";
import { canManagePatient, canWriteReport, canWriteShiftNote } from "@/lib/permissions";
import type { DischargeInput } from "@/lib/validations/discharge";
import type { PatientInput } from "@/lib/validations/patient";
import { REPORT_KEYS, reportValues, type ReportInput, type ShiftNoteInput } from "@/lib/validations/report";
import type { UserInput } from "@/lib/validations/user";
import { inputToRec, PATIENT_KEYS, patientToRec, recToFields, type Rec } from "@/lib/patient-fields";
import { keteranganKeluar } from "@/lib/ward";
import { combineDate, uid } from "@/lib/utils";

const DB_KEY = "siruang:db:v2";
const SESSION_KEY = "siruang:session:v1";
const EMPTY_DB: DB = { users: [], patients: [], reports: [], shiftNotes: [], auditLogs: [], passwords: {} };

/* Penyedia data MODE DUMMY: seluruh data disimpan di localStorage browser (tanpa backend). */


export function DummyDataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(EMPTY_DB);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const dbRef = useRef<DB>(EMPTY_DB);
  const sessionRef = useRef<string | null>(null);

  const commit = useCallback((next: DB) => {
    dbRef.current = next;
    setDb(next);
  }, []);

  /* Muat data (localStorage atau seed dummy) setelah mount */
  useEffect(() => {
    let data: DB | null = null;
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) data = JSON.parse(raw) as DB;
    } catch {
      data = null;
    }
    if (!data || !Array.isArray(data.users) || data.users.length === 0) data = buildSeed();
    dbRef.current = data;
    setDb(data);

    try {
      const sid = localStorage.getItem(SESSION_KEY);
      if (sid && data.users.some((u) => u.id === sid && u.aktif)) {
        sessionRef.current = sid;
        setSessionId(sid);
      }
    } catch {
      /* abaikan */
    }
    setReady(true);
  }, []);

  /* Simpan setiap perubahan */
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      /* abaikan (mis. penyimpanan penuh) */
    }
  }, [db, ready]);

  /** Pengguna yang sedang login: dipakai otomatis untuk audit trail. */
  const getActor = useCallback((): User => {
    const u = dbRef.current.users.find((x) => x.id === sessionRef.current && x.aktif);
    if (!u) throw new Error("Sesi berakhir. Silakan masuk kembali.");
    return u;
  }, []);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === sessionId && u.aktif) ?? null,
    [db.users, sessionId]
  );

  /* ---------- Auth ---------- */
  const login = useCallback((email: string, password: string): LoginResult => {
    const cur = dbRef.current;
    const u = cur.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || (cur.passwords[u.id] ?? DEMO_PASSWORD) !== password) {
      return { ok: false, error: "Email atau password salah." };
    }
    if (!u.aktif) return { ok: false, error: "Akun Anda dinonaktifkan. Hubungi kepala ruangan." };
    sessionRef.current = u.id;
    setSessionId(u.id);
    try {
      localStorage.setItem(SESSION_KEY, u.id);
    } catch {
      /* abaikan */
    }
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    sessionRef.current = null;
    setSessionId(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      /* abaikan */
    }
  }, []);

  /* ---------- Pasien ---------- */
  const addPatient = useCallback(
    (input: PatientInput): Patient => {
      const actor = getActor();
      const cur = dbRef.current;
      const now = new Date().toISOString();
      const pj = actor.role === "perawat" ? actor.id : input.perawatPJId || undefined;
      const rec = inputToRec(input);
      const patient: Patient = {
        id: uid("p"),
        ...recToFields(rec),
        tanggalMasuk: combineDate(input.tanggalMasuk),
        status: input.status === "sudah_keluar" ? "dirawat" : input.status,
        perawatPJId: pj,
        createdBy: actor.id,
        createdAt: now,
      };
      const log = buildLog(actor, {
        aksi: "tambah",
        entitas: "pasien",
        entitasId: patient.id,
        patientId: patient.id,
        patientNama: patient.nama,
        field: "Data pasien",
        before: "—",
        after: `${patient.noRekamMedis} · DPJP ${patient.dokter}`,
        deskripsi: `menambahkan pasien baru: ${patient.nama}`,
        waktu: now,
      });
      commit({ ...cur, patients: [patient, ...cur.patients], auditLogs: [log, ...cur.auditLogs] });
      return patient;
    },
    [commit, getActor]
  );

  const updatePatient = useCallback(
    (id: string, input: PatientInput): number => {
      const actor = getActor();
      const cur = dbRef.current;
      const patient = cur.patients.find((p) => p.id === id);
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

      const now = new Date().toISOString();
      const updated: Patient = {
        ...patient,
        ...recToFields(after),
        tanggalMasuk:
          after.tanggalMasuk === before.tanggalMasuk
            ? patient.tanggalMasuk
            : combineDate(after.tanggalMasuk as string, parseISO(patient.tanggalMasuk)),
        status: after.status as Patient["status"],
        perawatPJId: (after.perawatPJId as string) || undefined,
        updatedBy: actor.id,
        updatedAt: now,
      };

      const nameOf = (v: unknown) => cur.users.find((u) => u.id === v)?.nama ?? "—";
      const logs = changes.map((c) => {
        const aksi = aksiUntukField(c.field);
        const label = FIELD_LABEL[c.field] ?? c.field;
        const isPJ = c.field === "perawatPJId";
        return buildLog(actor, {
          aksi,
          entitas: "pasien",
          entitasId: id,
          patientId: id,
          patientNama: updated.nama,
          field: label,
          before: isPJ ? nameOf(c.before) : formatNilai(c.field, c.before),
          after: isPJ ? nameOf(c.after) : formatNilai(c.field, c.after),
          deskripsi: `${aksi === "update" ? "memperbarui" : "mengubah"} ${label.toLowerCase()} pasien ${updated.nama}`,
          waktu: now,
        });
      });

      commit({
        ...cur,
        patients: cur.patients.map((p) => (p.id === id ? updated : p)),
        auditLogs: [...logs, ...cur.auditLogs],
      });
      return changes.length;
    },
    [commit, getActor]
  );

  /** Discharge: data TIDAK dihapus, hanya status + tanggal + keterangan keluar. */
  const dischargePatient = useCallback(
    (id: string, input: DischargeInput) => {
      const actor = getActor();
      const cur = dbRef.current;
      const patient = cur.patients.find((p) => p.id === id);
      if (!patient) throw new Error("Data pasien tidak ditemukan.");
      if (!canManagePatient(actor, patient)) {
        throw new Error("Anda tidak memiliki wewenang memulangkan pasien ini.");
      }
      const now = new Date().toISOString();
      const updated: Patient = {
        ...patient,
        status: "sudah_keluar",
        tanggalKeluar: combineDate(input.tanggalKeluar),
        jenisKeluar: input.jenisKeluar,
        tujuanPindah: input.jenisKeluar === "dipindahkan" ? input.tujuanPindah?.trim() || undefined : undefined,
        keteranganKeluar: input.keterangan?.trim() || undefined,
        rencanaKeluar: undefined,
        updatedBy: actor.id,
        updatedAt: now,
      };
      const log = buildLog(actor, {
        aksi: "discharge",
        entitas: "pasien",
        entitasId: id,
        patientId: id,
        patientNama: patient.nama,
        field: "Status",
        before: formatNilai("status", patient.status),
        after: formatNilai("status", "sudah_keluar"),
        deskripsi: `memulangkan pasien ${patient.nama} (${keteranganKeluar(updated).toLowerCase()})`,
        waktu: now,
      });
      commit({
        ...cur,
        patients: cur.patients.map((p) => (p.id === id ? updated : p)),
        auditLogs: [log, ...cur.auditLogs],
      });
    },
    [commit, getActor]
  );

  /* ---------- Laporan ---------- */
  const saveReport = useCallback(
    (input: ReportInput): DailyReport => {
      const actor = getActor();
      const cur = dbRef.current;
      const patient = cur.patients.find((p) => p.id === input.patientId);
      if (!patient) throw new Error("Data pasien tidak ditemukan.");
      const existing = cur.reports.find(
        (r) => r.patientId === input.patientId && r.tanggal === input.tanggal && r.shift === input.shift
      );
      if (!canWriteReport(actor, patient, input.tanggal, existing)) {
        throw new Error("Anda tidak dapat mengisi atau mengubah laporan ini.");
      }
      const now = new Date().toISOString();
      const values = reportValues(input);

      if (existing) {
        const changes = diffObjects(existing as unknown as Rec, values as unknown as Rec, [...REPORT_KEYS]);
        if (changes.length === 0) return existing;
        const updated: DailyReport = { ...existing, ...values, updatedAt: now };
        const logs = changes.map((c) =>
          buildLog(actor, {
            aksi: "update",
            entitas: "laporan",
            entitasId: existing.id,
            patientId: patient.id,
            patientNama: patient.nama,
            field: FIELD_LABEL[c.field] ?? c.field,
            before: formatNilai(c.field, c.before),
            after: formatNilai(c.field, c.after),
            deskripsi: `memperbarui laporan shift ${input.shift} pasien ${patient.nama}`,
            waktu: now,
          })
        );
        commit({
          ...cur,
          reports: cur.reports.map((r) => (r.id === existing.id ? updated : r)),
          auditLogs: [...logs, ...cur.auditLogs],
        });
        return updated;
      }

      const report: DailyReport = {
        id: uid("r"),
        patientId: patient.id,
        tanggal: input.tanggal,
        shift: input.shift,
        ...values,
        perawatId: actor.id,
        createdAt: now,
      };
      const log = buildLog(actor, {
        aksi: "tambah",
        entitas: "laporan",
        entitasId: report.id,
        patientId: patient.id,
        patientNama: patient.nama,
        field: `Laporan shift ${input.shift}`,
        before: "—",
        after: values.kondisi,
        deskripsi: `menambahkan laporan shift ${input.shift} pasien ${patient.nama}`,
        waktu: now,
      });
      commit({ ...cur, reports: [report, ...cur.reports], auditLogs: [log, ...cur.auditLogs] });
      return report;
    },
    [commit, getActor]
  );

  /* ---------- Catatan operan & tim dinas ---------- */
  const saveShiftNote = useCallback(
    (input: ShiftNoteInput): ShiftNote => {
      const actor = getActor();
      const cur = dbRef.current;
      if (!canWriteShiftNote(actor, input.tanggal)) throw new Error("Catatan operan hanya dapat diisi untuk hari ini dan kemarin.");
      const existing = cur.shiftNotes.find((n) => n.tanggal === input.tanggal && n.shift === input.shift);
      const now = new Date().toISOString();
      const values = { timDinas: (input.timDinas ?? "").trim(), catatan: (input.catatan ?? "").trim() };
      const ket = `shift ${input.shift} tanggal ${input.tanggal}`;

      if (existing) {
        const changes = diffObjects(existing as unknown as Rec, values as unknown as Rec, ["timDinas", "catatan"]);
        if (changes.length === 0) return existing;
        const updated: ShiftNote = { ...existing, ...values, perawatId: actor.id, updatedAt: now };
        const logs = changes.map((c) =>
          buildLog(actor, {
            aksi: "update",
            entitas: "operan",
            entitasId: existing.id,
            field: c.field === "timDinas" ? "Tim Dinas" : "Catatan Operan",
            before: formatNilai(c.field, c.before),
            after: formatNilai(c.field, c.after),
            deskripsi: `memperbarui ${c.field === "timDinas" ? "tim dinas" : "catatan operan"} ${ket}`,
            waktu: now,
          })
        );
        commit({
          ...cur,
          shiftNotes: cur.shiftNotes.map((n) => (n.id === existing.id ? updated : n)),
          auditLogs: [...logs, ...cur.auditLogs],
        });
        return updated;
      }

      if (!values.timDinas && !values.catatan) throw new Error("Isi tim dinas atau catatan operan terlebih dahulu.");
      const note: ShiftNote = { id: uid("n"), tanggal: input.tanggal, shift: input.shift, ...values, perawatId: actor.id, createdAt: now };
      const log = buildLog(actor, {
        aksi: "tambah",
        entitas: "operan",
        entitasId: note.id,
        field: `Operan ${ket}`,
        before: "—",
        after: [values.timDinas, values.catatan].filter(Boolean).join(" | "),
        deskripsi: `mengisi catatan operan ${ket}`,
        waktu: now,
      });
      commit({ ...cur, shiftNotes: [note, ...cur.shiftNotes], auditLogs: [log, ...cur.auditLogs] });
      return note;
    },
    [commit, getActor]
  );

  /* ---------- Pengguna ---------- */
  const addUser = useCallback(
    (input: UserInput & { password: string }) => {
      const actor = getActor();
      if (actor.role !== "admin") throw new Error("Hanya kepala ruangan yang dapat menambah akun.");
      const cur = dbRef.current;
      const email = input.email.trim().toLowerCase();
      if (cur.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error("Email sudah terdaftar.");
      }
      const user: User = { id: uid("u"), nama: input.nama.trim(), email, role: input.role, aktif: true };
      const log = buildLog(actor, {
        aksi: "tambah",
        entitas: "pengguna",
        entitasId: user.id,
        field: "Akun pengguna",
        before: "—",
        after: `${formatNilai("role", user.role)} · ${user.email}`,
        deskripsi: `menambahkan akun pengguna: ${user.nama}`,
      });
      commit({
        ...cur,
        users: [...cur.users, user],
        passwords: { ...cur.passwords, [user.id]: input.password },
        auditLogs: [log, ...cur.auditLogs],
      });
    },
    [commit, getActor]
  );

  const updateUser = useCallback(
    (id: string, patch: { nama?: string; role?: Role; aktif?: boolean }): number => {
      const actor = getActor();
      const cur = dbRef.current;
      const target = cur.users.find((u) => u.id === id);
      if (!target) throw new Error("Akun tidak ditemukan.");
      const isSelf = actor.id === id;
      if (!isSelf && actor.role !== "admin") throw new Error("Anda tidak memiliki wewenang mengubah akun ini.");
      if (isSelf && (patch.role !== undefined || patch.aktif !== undefined)) {
        if (patch.role !== target.role || patch.aktif !== target.aktif) {
          throw new Error("Anda tidak dapat mengubah role atau status akun Anda sendiri.");
        }
      }
      const before: Rec = { nama: target.nama, role: target.role, aktif: target.aktif };
      const after: Rec = {
        nama: patch.nama?.trim() ?? target.nama,
        role: patch.role ?? target.role,
        aktif: patch.aktif ?? target.aktif,
      };
      const changes = diffObjects(before, after, ["nama", "role", "aktif"]);
      if (changes.length === 0) return 0;
      const updated: User = {
        ...target,
        nama: after.nama as string,
        role: after.role as Role,
        aktif: after.aktif as boolean,
      };
      const logs = changes.map((c) =>
        buildLog(actor, {
          aksi: "edit",
          entitas: "pengguna",
          entitasId: id,
          field: FIELD_LABEL[c.field] ?? c.field,
          before: formatNilai(c.field, c.before),
          after: formatNilai(c.field, c.after),
          deskripsi: `mengubah ${(FIELD_LABEL[c.field] ?? c.field).toLowerCase()} akun ${updated.nama}`,
        })
      );
      commit({
        ...cur,
        users: cur.users.map((u) => (u.id === id ? updated : u)),
        auditLogs: [...logs, ...cur.auditLogs],
      });
      return changes.length;
    },
    [commit, getActor]
  );

  const changePassword = useCallback(
    (current: string, next: string) => {
      const actor = getActor();
      const cur = dbRef.current;
      if ((cur.passwords[actor.id] ?? DEMO_PASSWORD) !== current) {
        throw new Error("Password saat ini tidak sesuai.");
      }
      commit({ ...cur, passwords: { ...cur.passwords, [actor.id]: next } });
    },
    [commit, getActor]
  );

  const value = useMemo<DataContextValue>(
    () => ({
      ready,
      currentUser,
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
    [
      ready,
      currentUser,
      db,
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
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
