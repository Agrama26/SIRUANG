"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, LogOut, Pencil, Plus, Search, SearchX, X } from "lucide-react";
import type { Patient, PatientStatus } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { canManagePatient } from "@/lib/permissions";
import { cn, formatTanggal } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, buttonClasses } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { PatientForm } from "./PatientForm";
import { DischargeDialog } from "./DischargeDialog";

type Filter = "semua" | Exclude<PatientStatus, "sudah_keluar">;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "dirawat", label: "Dirawat" },
  { value: "persiapan_keluar", label: "Persiapan Keluar" },
];

export function PatientList() {
  const router = useRouter();
  const { user } = useAuth();
  const { patients } = useData();

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("semua");
  const [mine, setMine] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | undefined>();
  const [discharging, setDischarging] = useState<Patient | null>(null);

  const active = useMemo(() => patients.filter((p) => p.status !== "sudah_keluar"), [patients]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return active
      .filter((p) => filter === "semua" || p.status === filter)
      .filter((p) => !mine || p.perawatPJId === user?.id)
      .filter(
        (p) => !term || p.nama.toLowerCase().includes(term) || p.noRekamMedis.toLowerCase().includes(term)
      )
      .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk));
  }, [active, filter, mine, q, user?.id]);

  if (!user) return null;

  const openAdd = () => {
    setEditing(undefined);
    setFormOpen(true);
  };
  const openEdit = (p: Patient) => {
    setEditing(p);
    setFormOpen(true);
  };

  const Actions = ({ p, stacked }: { p: Patient; stacked?: boolean }) => {
    const can = canManagePatient(user, p);
    return (
      <div className={cn("flex items-center gap-1", stacked && "gap-2")} onClick={(e) => e.stopPropagation()}>
        <Link
          href={`/pasien/${p.id}`}
          className={stacked ? buttonClasses("secondary", "sm", "flex-1") : "icon-btn md:!h-8 md:!w-8"}
          aria-label={`Detail ${p.nama}`}
          title="Detail"
        >
          <Eye className="h-4 w-4" />
          {stacked && "Detail"}
        </Link>
        {can && (
          <button
            type="button"
            onClick={() => openEdit(p)}
            className={stacked ? buttonClasses("secondary", "sm", "flex-1") : "icon-btn"}
            aria-label={`Edit ${p.nama}`}
            title="Edit"
          >
            <Pencil className="h-4 w-4" />
            {stacked && "Edit"}
          </button>
        )}
        {can && (
          <button
            type="button"
            onClick={() => setDischarging(p)}
            className={stacked ? buttonClasses("secondary", "sm", "flex-1") : "icon-btn md:!h-8 md:!w-8 hover:!bg-red-50 hover:!text-red-600"}
            aria-label={`Pulangkan ${p.nama}`}
            title="Pulangkan"
          >
            <LogOut className="h-4 w-4" />
            {stacked && "Pulangkan"}
          </button>
        )}
      </div>
    );
  };

  const columns: Column<Patient>[] = [
    { key: "rm", header: "No. RM", cell: (p) => <span className="whitespace-nowrap font-mono text-xs">{p.noRekamMedis}</span> },
    {
      key: "nama",
      header: "Pasien",
      cell: (p) => (
        <div className="whitespace-nowrap leading-tight">
          <p className="font-medium">{p.nama}</p>
          <p className="text-xs text-ink-muted">
            {p.jenisKelamin === "L" ? "Laki-laki" : "Perempuan"} · {p.umur} th
          </p>
        </div>
      ),
    },
    {
      key: "diagnosis",
      header: "Diagnosis",
      cell: (p) => (
        <span className="block truncate" title={p.diagnosis}>
          {p.diagnosis}
        </span>
      ),
      className: "w-full max-w-0",
    },
    { key: "dokter", header: "Dokter", cell: (p) => <span className="whitespace-nowrap">{p.dokter}</span>, className: "hidden xl:table-cell" },
    { key: "kamar", header: "Kamar", cell: (p) => <span className="whitespace-nowrap">{p.kamar}</span> },
    { key: "masuk", header: "Masuk", cell: (p) => <span className="whitespace-nowrap">{formatTanggal(p.tanggalMasuk)}</span>, className: "hidden xl:table-cell" },
    { key: "status", header: "Status", cell: (p) => <span className="whitespace-nowrap"><StatusBadge status={p.status} /></span> },
  ];

  const hasFilter = q.trim() !== "" || filter !== "semua" || mine;

  return (
    <>
      <PageHeader
        title="Data Pasien"
        description={`${active.length} pasien sedang dirawat di ruangan.`}
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" aria-hidden /> Tambah Pasien
          </Button>
        }
      />

      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative lg:w-80 lg:shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama pasien atau nomor rekam medis…"
            aria-label="Cari pasien"
            className="input pl-9 pr-10"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-ink-muted"
              aria-label="Hapus pencarian"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={cn(
                "min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors",
                filter === f.value
                  ? "border-brand bg-brand-soft text-brand-dark"
                  : "border-line bg-surface text-ink-muted hover:bg-slate-50"
              )}
            >
              {f.label}
            </button>
          ))}
          {user.role === "perawat" && (
            <button
              type="button"
              onClick={() => setMine((v) => !v)}
              aria-pressed={mine}
              className={cn(
                "min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors",
                mine ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
              )}
            >
              Pasien saya
            </button>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={hasFilter ? SearchX : undefined}
          title={hasFilter ? "Pasien tidak ditemukan" : "Belum ada pasien di ruangan"}
          description={
            hasFilter
              ? "Coba ubah kata kunci atau filter status."
              : "Tambahkan pasien baru untuk mulai mencatat laporan perkembangan."
          }
          action={
            hasFilter ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setQ("");
                  setFilter("semua");
                  setMine(false);
                }}
              >
                Reset pencarian
              </Button>
            ) : (
              <Button onClick={openAdd}>
                <Plus className="h-4 w-4" aria-hidden /> Tambah Pasien
              </Button>
            )
          }
        />
      ) : (
        <>
          <p className="mb-2 text-xs text-ink-muted">
            Menampilkan {rows.length} dari {active.length} pasien
          </p>
          <ResponsiveList
            rows={rows}
            columns={columns}
            rowKey={(p) => p.id}
            onRowClick={(p) => router.push(`/pasien/${p.id}`)}
            mobileCard={(p) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{p.nama}</p>
                    <p className="text-xs text-ink-muted">
                      {p.noRekamMedis} · {p.jenisKelamin === "L" ? "L" : "P"}, {p.umur} th
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-sm">{p.diagnosis}</p>
                <dl className="grid grid-cols-2 gap-2 text-xs text-ink-muted">
                  <div>
                    <dt>Kamar</dt>
                    <dd className="font-medium text-ink">{p.kamar}</dd>
                  </div>
                  <div>
                    <dt>Masuk</dt>
                    <dd className="font-medium text-ink">{formatTanggal(p.tanggalMasuk)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt>Dokter</dt>
                    <dd className="font-medium text-ink">{p.dokter}</dd>
                  </div>
                </dl>
                <Actions p={p} stacked />
              </div>
            )}
          />
        </>
      )}

      <PatientForm open={formOpen} onClose={() => setFormOpen(false)} patient={editing} />
      <DischargeDialog patient={discharging} onClose={() => setDischarging(null)} />
    </>
  );
}
