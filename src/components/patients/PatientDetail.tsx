"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardList, History, LogOut, Pencil, UserX } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { canManagePatient } from "@/lib/permissions";
import { DAS_HARI_KE, KETERGANTUNGAN_LABEL, MASALAH_LABEL, RENCANA_KELUAR_LABEL } from "@/lib/constants";
import { dasDates, endDate, hariKeRsj, keteranganKeluar, startDate } from "@/lib/ward";
import { cn, formatTanggal, formatTanggalWaktu, lamaRawat, todayStr } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/Button";
import { KelompokBadge, StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ReportTimeline } from "@/components/reports/ReportTimeline";
import { AuditTable } from "@/components/audit/AuditTable";
import { PatientForm } from "./PatientForm";
import { DischargeDialog } from "./DischargeDialog";

type Tab = "laporan" | "perubahan";

const differenceHari = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`)) / 86_400_000);

export function PatientDetail({ patientId, backHref }: { patientId: string; backHref: string }) {
  const { user } = useAuth();
  const { patients, reports, users, auditLogs } = useData();
  const [tab, setTab] = useState<Tab>("laporan");
  const [editOpen, setEditOpen] = useState(false);
  const [dischargeOpen, setDischargeOpen] = useState(false);

  const patient = patients.find((p) => p.id === patientId);
  const patientReports = useMemo(() => reports.filter((r) => r.patientId === patientId), [reports, patientId]);
  const patientLogs = useMemo(() => auditLogs.filter((l) => l.patientId === patientId), [auditLogs, patientId]);

  if (!patient) {
    return (
      <EmptyState
        icon={UserX}
        title="Data pasien tidak ditemukan"
        description="Pasien mungkin tidak ada atau tautan yang dibuka tidak valid."
        action={
          <Link href={backHref} className={buttonClasses("secondary")}>
            Kembali
          </Link>
        }
      />
    );
  }

  const canManage = canManagePatient(user, patient);
  const nameOf = (id?: string) => users.find((u) => u.id === id)?.nama;
  const pj = nameOf(patient.perawatPJId);
  const outpatient = patient.status === "sudah_keluar";

  const alamat = [patient.desa, patient.kecamatan, patient.kabupaten].filter(Boolean).join(", ");
  const das = dasDates(patient);
  const hariIni = todayStr();
  const lamaRuang = Math.max(1, differenceHari(startDate(patient), endDate(patient) ?? hariIni) + (outpatient ? 0 : 1));

  const info: [string, string][] = [
    ["No. Rekam Medis", patient.noRekamMedis],
    ["Umur", `${patient.umur} tahun`],
    ["Alamat", alamat || "—"],
    ["DPJP", patient.dokter],
    ["Jaminan", patient.jaminan || "—"],
    ["Kelompok perawatan", patient.kelompok ? `Kelompok ${patient.kelompok}` : "Belum ada kelompok"],
    ["Masalah keperawatan", patient.masalahKeperawatan?.length ? patient.masalahKeperawatan.map((m) => MASALAH_LABEL[m]).join(", ") : "Belum diisi"],
    ["Tingkat ketergantungan", patient.ketergantungan ? KETERGANTUNGAN_LABEL[patient.ketergantungan] : "Belum diisi"],
    ["Perawat penanggung jawab", pj ?? "Belum ditentukan"],
    ["Tanggal masuk RSJ", formatTanggal(patient.tanggalMasuk)],
    ["Pindahan dari", patient.pindahanDari ? `${patient.pindahanDari}${patient.tanggalPindah ? ` (${formatTanggal(patient.tanggalPindah)})` : ""}` : "Langsung masuk ruangan ini"],
    ["Lama dirawat di RSJ", `${lamaRawat(patient.tanggalMasuk, patient.tanggalKeluar)} hari`],
    ["Hari rawat di ruangan ini", `${lamaRuang} hari`],
  ];
  if (!outpatient) info.push(["Hari ke- (sejak masuk RSJ)", `Hari ke-${hariKeRsj(patient, hariIni)}`]);
  if (patient.status === "persiapan_keluar" && patient.rencanaKeluar) {
    info.push(["Rencana pulang", RENCANA_KELUAR_LABEL[patient.rencanaKeluar]]);
  }
  if (outpatient && patient.tanggalKeluar) {
    info.push(["Tanggal keluar", formatTanggal(patient.tanggalKeluar)], ["Jenis keluar", keteranganKeluar(patient)]);
    if (patient.keteranganKeluar) info.push(["Keterangan", patient.keteranganKeluar]);
  }

  return (
    <>
      <Link href={backHref} className="mb-4 inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Kembali
      </Link>

      <section className="card p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{patient.nama}</h1>
              <StatusBadge status={patient.status} />
              <KelompokBadge kelompok={patient.kelompok} />
            </div>
            <p className="mt-1 text-sm text-ink-muted">{patient.noRekamMedis}</p>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" aria-hidden /> Edit
              </Button>
              <Button variant="secondary" onClick={() => setDischargeOpen(true)}>
                <LogOut className="h-4 w-4" aria-hidden /> Pulangkan
              </Button>
            </div>
          )}
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {info.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">{k}</dt>
              <dd className="mt-0.5 text-sm">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 border-t border-line pt-4">
          <h2 className="text-xs font-medium uppercase tracking-wide text-ink-muted">Jadwal DAS</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-3">
            {das.map((d, i) => {
              const lewat = d < hariIni;
              const hariIniD = d === hariIni;
              return (
                <li key={d} className={cn("rounded-lg border px-3 py-2 text-sm", hariIniD ? "border-amber-300 bg-amber-50" : lewat ? "border-line bg-slate-50 text-ink-muted" : "border-line")}>
                  <span className="block text-xs text-ink-muted">
                    DAS {i + 1} · hari ke-{DAS_HARI_KE[i]}
                  </span>
                  <span className="font-medium">{formatTanggal(d)}</span>
                  {hariIniD && <span className="ml-2 text-xs font-medium text-amber-700">Hari ini</span>}
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 text-xs text-ink-muted">Dihitung dari tanggal masuk RSJ (hari ke-43, ke-104, dan ke-180).</p>
        </div>

        <p className="mt-5 border-t border-line pt-3 text-xs text-ink-muted">
          Dicatat oleh {nameOf(patient.createdBy) ?? "—"} pada {formatTanggalWaktu(patient.createdAt)}
          {patient.updatedAt && (
            <>
              {" · "}Terakhir diperbarui oleh {nameOf(patient.updatedBy) ?? "—"} pada {formatTanggalWaktu(patient.updatedAt)}
            </>
          )}
        </p>
      </section>

      <div className="mt-6 flex gap-1 border-b border-line" role="tablist" aria-label="Riwayat pasien">
        {(
          [
            { v: "laporan", label: "Riwayat Laporan", icon: ClipboardList, count: patientReports.length },
            { v: "perubahan", label: "Riwayat Perubahan Data", icon: History, count: patientLogs.length },
          ] as const
        ).map(({ v, label, icon: Icon, count }) => (
          <button
            key={v}
            role="tab"
            aria-selected={tab === v}
            onClick={() => setTab(v)}
            className={cn(
              "-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors sm:px-4",
              tab === v ? "border-brand text-brand-dark" : "border-transparent text-ink-muted hover:text-ink"
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            <span>{label}</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{count}</span>
          </button>
        ))}
      </div>

      <div className="mt-5" role="tabpanel">
        {tab === "laporan" ? (
          <ReportTimeline reports={patientReports} users={users} />
        ) : patientLogs.length === 0 ? (
          <EmptyState icon={History} title="Belum ada perubahan tercatat" description="Perubahan data pasien akan muncul di sini secara otomatis." />
        ) : (
          <AuditTable logs={patientLogs} showPatient={false} />
        )}
      </div>

      <PatientForm open={editOpen} onClose={() => setEditOpen(false)} patient={patient} />
      <DischargeDialog
        patient={dischargeOpen ? patient : null}
        onClose={() => setDischargeOpen(false)}
      />
    </>
  );
}
