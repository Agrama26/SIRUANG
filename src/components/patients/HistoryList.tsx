"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { History, Search, SearchX } from "lucide-react";
import { useData } from "@/context/DataContext";
import type { JenisKeluar, Patient } from "@/types";
import { JENIS_KELUAR_LABEL } from "@/lib/constants";
import { ringkasLaporan } from "@/lib/report-text";
import { formatTanggal, isoToDateStr, lamaRawat } from "@/lib/utils";
import { MasalahTags } from "./MasalahTags";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/FormField";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { KeluarBadge } from "@/components/ui/Badge";

/** Daftar pasien yang sudah keluar, dengan pencarian dan filter rentang tanggal keluar. */
export function HistoryList() {
  const router = useRouter();
  const { patients, reports } = useData();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [jenis, setJenis] = useState<JenisKeluar | "">("");
  const [kab, setKab] = useState("");

  const discharged = useMemo(() => patients.filter((p) => p.status === "sudah_keluar"), [patients]);

  const daftarKab = useMemo(
    () => Array.from(new Set(discharged.map((p) => p.kabupaten).filter((v): v is string => Boolean(v)))).sort((a, b) => a.localeCompare(b, "id")),
    [discharged]
  );

  /** Catatan klinis terakhir: kondisi pada laporan terbaru pasien. */
  const lastNote = useMemo(() => {
    const m = new Map<string, string>();
    const sorted = [...reports].sort((a, b) => `${a.tanggal}${a.createdAt}`.localeCompare(`${b.tanggal}${b.createdAt}`));
    for (const r of sorted) m.set(r.patientId, ringkasLaporan(r));
    return m;
  }, [reports]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return discharged
      .filter((p) => !term || p.nama.toLowerCase().includes(term) || p.noRekamMedis.toLowerCase().includes(term))
      .filter((p) => !jenis || p.jenisKeluar === jenis)
      .filter((p) => !kab || p.kabupaten === kab)
      .filter((p) => {
        const out = p.tanggalKeluar ? isoToDateStr(p.tanggalKeluar) : "";
        return (!from || out >= from) && (!to || out <= to);
      })
      .sort((a, b) => (b.tanggalKeluar ?? "").localeCompare(a.tanggalKeluar ?? ""));
  }, [discharged, q, from, to, jenis, kab]);

  const reportCount = (id: string) => reports.filter((r) => r.patientId === id).length;
  const hasFilter = q !== "" || from !== "" || to !== "" || jenis !== "" || kab !== "";
  const reset = () => {
    setQ("");
    setFrom("");
    setTo("");
    setJenis("");
    setKab("");
  };

  const columns: Column<Patient>[] = [
    { key: "rm", header: "No. RM", cell: (p) => <span className="whitespace-nowrap font-mono text-xs">{p.noRekamMedis}</span> },
    { key: "nama", header: "Pasien", cell: (p) => <span className="font-medium">{p.nama}</span> },
    { key: "dpjp", header: "DPJP", cell: (p) => p.dokter, className: "hidden md:table-cell" },
    {
      key: "alamat",
      header: "Alamat",
      cell: (p) => <span className="line-clamp-2 text-xs">{[p.desa, p.kecamatan, p.kabupaten].filter(Boolean).join(", ") || "—"}</span>,
      className: "hidden lg:table-cell",
    },
    { key: "ket", header: "Jenis keluar", cell: (p) => <KeluarBadge jenis={p.jenisKeluar} tujuan={p.tujuanPindah} /> },
    { key: "masuk", header: "Masuk", cell: (p) => <span className="whitespace-nowrap">{formatTanggal(p.tanggalMasuk)}</span> },
    { key: "keluar", header: "Keluar", cell: (p) => <span className="whitespace-nowrap">{p.tanggalKeluar ? formatTanggal(p.tanggalKeluar) : "—"}</span> },
    { key: "masalah", header: "Masalah keperawatan", cell: (p) => <MasalahTags masalah={p.masalahKeperawatan} />, className: "hidden xl:table-cell" },
    { key: "lama", header: "Lama rawat", cell: (p) => `${lamaRawat(p.tanggalMasuk, p.tanggalKeluar)} hari`, className: "hidden lg:table-cell" },
    { key: "laporan", header: "Laporan", cell: (p) => reportCount(p.id), className: "hidden lg:table-cell" },
    {
      key: "catatan",
      header: "Catatan klinis terakhir",
      cell: (p) => <span className="line-clamp-2 max-w-[18rem] text-xs text-ink-muted">{lastNote.get(p.id) ?? "—"}</span>,
      className: "hidden xl:table-cell",
    },
  ];

  return (
    <>
      <PageHeader
        title="Riwayat Pasien"
        description="Pasien yang sudah keluar. Data, laporan, dan riwayat perubahannya tetap tersimpan."
      />

      <div className="card mb-4 grid gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-[1fr_auto_auto_auto_auto_auto]">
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
        <Field label="Jenis keluar">
          <select value={jenis} onChange={(e) => setJenis(e.target.value as JenisKeluar | "")} className="input pr-8">
            <option value="">Semua</option>
            {(Object.keys(JENIS_KELUAR_LABEL) as JenisKeluar[]).map((k) => (
              <option key={k} value={k}>
                {JENIS_KELUAR_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kabupaten / Kota">
          <select value={kab} onChange={(e) => setKab(e.target.value)} className="input pr-8">
            <option value="">Semua</option>
            {daftarKab.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </Field>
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
                  <KeluarBadge jenis={p.jenisKeluar} tujuan={p.tujuanPindah} />
                </div>
                <p className="text-sm">DPJP {p.dokter}{p.kabupaten ? ` · ${p.kabupaten}` : ""}</p>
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
