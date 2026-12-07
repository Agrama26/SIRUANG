"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Bed, BedDouble, BellRing, ClipboardCheck, LogIn, LogOut, UserRoundCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { KAPASITAS_TEMPAT_TIDUR, KETERGANTUNGAN_LABEL, MASALAH_SINGKAT, MASALAH_URUT, SHIFTS, SHIFT_LABEL, STATUS_LABEL } from "@/lib/constants";
import { formatTanggalPanjang, getShiftContext, isoToDateStr, salam, todayStr } from "@/lib/utils";
import { onRoster, peringatanDAS, startDate } from "@/lib/ward";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "./StatCard";
import { ShiftChart } from "./ShiftChart";
import { DistribusiChart } from "./DistribusiChart";
import { RecentActivity } from "./RecentActivity";
import { DasBadge, ShiftBadge, StatusBadge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export function DashboardView() {
  const { user } = useAuth();
  const { patients, reports, auditLogs } = useData();

  const data = useMemo(() => {
    const today = todayStr();
    const aktif = patients.filter((p) => p.status !== "sudah_keluar");
    const masukHariIni = patients.filter((p) => startDate(p) === today).length;
    const keluarHariIni = patients.filter((p) => p.tanggalKeluar && isoToDateStr(p.tanggalKeluar) === today).length;
    const dirawat = aktif.filter((p) => p.status === "dirawat").length;
    const persiapan = aktif.filter((p) => p.status === "persiapan_keluar").length;

    // Pasien yang tampil di lembar laporan hari ini (termasuk yang keluar hari ini).
    const rosterHariIni = patients.filter((p) => onRoster(p, today));
    const laporanHariIni = reports.filter((r) => r.tanggal === today);
    const perShift = SHIFTS.map((s) => ({
      name: s.label,
      jam: s.jam,
      terisi: laporanHariIni.filter((r) => r.shift === s.value).length,
    }));

    const ctx = getShiftContext();
    const belumShiftIni = aktif.filter(
      (p) => !reports.some((r) => r.patientId === p.id && r.tanggal === ctx.date && r.shift === ctx.shift)
    ).length;

    const masalah = MASALAH_URUT.map((m) => ({
      name: MASALAH_SINGKAT[m],
      jumlah: aktif.filter((p) => p.masalahKeperawatan?.includes(m)).length,
    }));
    const ketergantungan = (Object.keys(KETERGANTUNGAN_LABEL) as (keyof typeof KETERGANTUNGAN_LABEL)[]).map((k) => ({
      name: KETERGANTUNGAN_LABEL[k],
      jumlah: aktif.filter((p) => p.ketergantungan === k).length,
    }));
    const das = peringatanDAS(patients, today);

    return { aktif, rosterN: rosterHariIni.length, masukHariIni, keluarHariIni, dirawat, persiapan, perShift, ctx, belumShiftIni, masalah, ketergantungan, das };
  }, [patients, reports]);

  if (!user) return null;
  const isAdmin = user.role === "admin";
  const logs = (isAdmin ? auditLogs : auditLogs.filter((l) => l.userId === user.id)).slice(0, 6);
  const totalAktif = Math.max(data.aktif.length, 1);

  return (
    <>
      <PageHeader
        title={`${salam()}, ${user.nama.split(",")[0]}`}
        description={formatTanggalPanjang(todayStr())}
        actions={<ShiftBadge shift={data.ctx.shift} />}
      />

      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4 xl:grid-cols-6">
        <StatCard icon={Bed} label="Kapasitas tempat tidur" value={KAPASITAS_TEMPAT_TIDUR} tone="slate" hint={`${Math.max(KAPASITAS_TEMPAT_TIDUR - data.aktif.length, 0)} tempat tidur kosong`} />
        <StatCard icon={BedDouble} label="Pasien aktif" value={data.aktif.length} hint="Termasuk persiapan pulang" />
        <StatCard icon={LogIn} label="Masuk / pindahan hari ini" value={data.masukHariIni} tone="blue" />
        <StatCard icon={LogOut} label="Keluar / dipindahkan hari ini" value={data.keluarHariIni} tone="slate" />
        <StatCard icon={UserRoundCheck} label="Persiapan pulang" value={data.persiapan} tone="amber" />
        <StatCard icon={BellRing} label="Peringatan DAS" value={data.das.length} tone="amber" hint="Mendekati / melewati batas" />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-4 sm:p-5" aria-label="Peringatan DAS">
          <h2 className="text-base font-semibold">Peringatan DAS</h2>
          <p className="mb-3 text-sm text-ink-muted">DAS 1 hari ke-43, DAS 2 hari ke-104, DAS 3 hari ke-180.</p>
          {data.das.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">Tidak ada pasien yang mendekati batas DAS.</p>
          ) : (
            <ul className="max-h-64 divide-y divide-line overflow-y-auto">
              {data.das.map((d) => (
                <li key={`${d.patient.id}-${d.das}`} className="flex items-center justify-between gap-2 py-2">
                  <Link href={`/pasien/${d.patient.id}`} className="min-w-0 truncate text-sm font-medium hover:text-brand-dark hover:underline">
                    {d.patient.nama}
                  </Link>
                  <DasBadge das={d.das} selisih={d.selisih} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Masalah keperawatan</h2>
          <p className="mb-3 text-sm text-ink-muted">Pasien aktif (satu pasien dapat memiliki lebih dari satu masalah).</p>
          <DistribusiChart data={data.masalah} label="Grafik distribusi masalah keperawatan pasien aktif" />
        </section>
        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Tingkat ketergantungan</h2>
          <p className="mb-3 text-sm text-ink-muted">Pasien aktif menurut tingkat ketergantungan.</p>
          <DistribusiChart data={data.ketergantungan} label="Grafik distribusi tingkat ketergantungan pasien aktif" />
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-4 sm:p-5 lg:col-span-2">
          <h2 className="text-base font-semibold">Laporan hari ini per shift</h2>
          <p className="mb-4 text-sm text-ink-muted">Jumlah pasien yang sudah dilaporkan pada setiap shift.</p>
          <ShiftChart data={data.perShift} max={data.rosterN} />
          <ul className="mt-3 grid grid-cols-3 gap-2 text-center text-xs text-ink-muted">
            {data.perShift.map((s) => (
              <li key={s.name} className="rounded-lg bg-slate-50 px-2 py-2">
                <span className="block font-medium text-ink">
                  {s.terisi} / {data.rosterN}
                </span>
                {s.name} · {s.jam}
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Pasien menurut status</h2>
          <p className="mb-4 text-sm text-ink-muted">Pasien yang sedang berada di ruangan.</p>
          <ul className="space-y-4">
            {[
              { status: "dirawat" as const, count: data.dirawat },
              { status: "persiapan_keluar" as const, count: data.persiapan },
            ].map(({ status, count }) => (
              <li key={status}>
                <div className="flex items-center justify-between">
                  <StatusBadge status={status} />
                  <span className="text-sm font-semibold">{count}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                  <div
                    className={status === "dirawat" ? "h-full bg-brand" : "h-full bg-amber-400"}
                    style={{ width: `${Math.round((count / totalAktif) * 100)}%` }}
                  />
                </div>
                <span className="sr-only">
                  {STATUS_LABEL[status]}: {count} pasien
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-4 sm:p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">{isAdmin ? "Aktivitas terbaru perawat" : "Aktivitas saya"}</h2>
            {isAdmin && (
              <Link href="/aktivitas" className="inline-flex items-center gap-1 text-sm font-medium text-brand-dark hover:underline">
                Lihat semua <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </div>
          <div className="mt-2">
            <RecentActivity logs={logs} showUser={isAdmin} />
          </div>
        </section>

        <section className="card flex flex-col p-4 sm:p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand-dark">
            <ClipboardCheck className="h-5 w-5" aria-hidden />
          </span>
          <h2 className="mt-3 text-base font-semibold">{SHIFT_LABEL[data.ctx.shift]} berjalan</h2>
          {data.belumShiftIni > 0 ? (
            <p className="mt-1 text-sm text-ink-muted">
              <span className="font-semibold text-ink">{data.belumShiftIni} pasien</span> belum memiliki laporan pada shift ini.
            </p>
          ) : (
            <p className="mt-1 text-sm text-ink-muted">Semua pasien sudah dilaporkan pada shift ini. Terima kasih.</p>
          )}
          <Link href="/laporan-harian" className={buttonClasses("primary", "md", "mt-auto w-full")}>
            Isi laporan
          </Link>
        </section>
      </div>
    </>
  );
}
