"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { History, Search, SearchX } from "lucide-react";
import { useData } from "@/context/DataContext";
import type { Patient } from "@/types";
import { MASALAH_SINGKAT } from "@/lib/constants";
import { formatTanggal, isoToDateStr, lamaRawat } from "@/lib/utils";
import { keteranganKeluar } from "@/lib/ward";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/FormField";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatusBadge } from "@/components/ui/Badge";

/** Daftar pasien yang sudah keluar, dengan pencarian dan filter rentang tanggal keluar. */
export function HistoryList() {
  const router = useRouter();
  const { patients, reports } = useData();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const discharged = useMemo(() => patients.filter((p) => p.status === "sudah_keluar"), [patients]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return discharged
      .filter((p) => !term || p.nama.toLowerCase().includes(term) || p.noRekamMedis.toLowerCase().includes(term))
      .filter((p) => {
        const out = p.tanggalKeluar ? isoToDateStr(p.tanggalKeluar) : "";
        return (!from || out >= from) && (!to || out <= to);
      })
      .sort((a, b) => (b.tanggalKeluar ?? "").localeCompare(a.tanggalKeluar ?? ""));
  }, [discharged, q, from, to]);

  const reportCount = (id: string) => reports.filter((r) => r.patientId === id).length;
  const hasFilter = q !== "" || from !== "" || to !== "";
  const reset = () => {
    setQ("");
    setFrom("");
    setTo("");
  };

  const columns: Column<Patient>[] = [
    { key: "rm", header: "No. RM", cell: (p) => <span className="whitespace-nowrap font-mono text-xs">{p.noRekamMedis}</span> },
    { key: "nama", header: "Pasien", cell: (p) => <span className="font-medium">{p.nama}</span> },
    { key: "dpjp", header: "DPJP", cell: (p) => p.dokter, className: "hidden md:table-cell" },
    { key: "ket", header: "Keterangan keluar", cell: (p) => <span className="whitespace-nowrap">{keteranganKeluar(p)}</span> },
    { key: "masuk", header: "Masuk", cell: (p) => <span className="whitespace-nowrap">{formatTanggal(p.tanggalMasuk)}</span> },
    { key: "keluar", header: "Keluar", cell: (p) => <span className="whitespace-nowrap">{p.tanggalKeluar ? formatTanggal(p.tanggalKeluar) : "—"}</span> },
    { key: "masalah", header: "Masalah keperawatan", cell: (p) => (p.masalahKeperawatan ? MASALAH_SINGKAT[p.masalahKeperawatan] : "—"), className: "hidden xl:table-cell" },
    { key: "lama", header: "Lama rawat", cell: (p) => `${lamaRawat(p.tanggalMasuk, p.tanggalKeluar)} hari`, className: "hidden lg:table-cell" },
    { key: "laporan", header: "Laporan", cell: (p) => reportCount(p.id), className: "hidden lg:table-cell" },
  ];

  return (
    <>
      <PageHeader
        title="Riwayat Pasien"
        description="Pasien yang sudah keluar. Data, laporan, dan riwayat perubahannya tetap tersimpan."
      />

      <div className="card mb-4 grid gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-[1fr_auto_auto_auto]">
        <div className="relative sm:col-span-2 lg:col-span-1 lg:self-end">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama atau nomor rekam medis…"
            aria-label="Cari pasien"
            className="input pl-9"
          />
        </div>
        <Field label="Keluar dari">
          <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Keluar sampai">
          <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <div className="flex items-end">
          <Button variant="secondary" className="w-full" onClick={reset} disabled={!hasFilter}>
            Reset
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={hasFilter ? SearchX : History}
          title={hasFilter ? "Tidak ada riwayat yang cocok" : "Belum ada pasien yang keluar"}
          description={
            hasFilter ? "Ubah kata kunci atau rentang tanggal." : "Pasien yang dipulangkan akan otomatis muncul di sini."
          }
        />
      ) : (
        <>
          <p className="mb-2 text-xs text-ink-muted">{rows.length} pasien</p>
          <ResponsiveList
            rows={rows}
            columns={columns}
            rowKey={(p) => p.id}
            onRowClick={(p) => router.push(`/riwayat-pasien/${p.id}`)}
            mobileCard={(p) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{p.nama}</p>
                    <p className="text-xs text-ink-muted">{p.noRekamMedis}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-sm">{keteranganKeluar(p)} · DPJP {p.dokter}</p>
                <p className="text-xs text-ink-muted">
                  {formatTanggal(p.tanggalMasuk)} → {p.tanggalKeluar ? formatTanggal(p.tanggalKeluar) : "—"} ·{" "}
                  {lamaRawat(p.tanggalMasuk, p.tanggalKeluar)} hari · {reportCount(p.id)} laporan
                </p>
              </div>
            )}
          />
        </>
      )}
    </>
  );
}
