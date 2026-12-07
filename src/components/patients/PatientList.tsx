"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, LogOut, Pencil, Plus, Search, SearchX, X } from "lucide-react";
import type { Patient, PatientStatus } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { canManagePatient } from "@/lib/permissions";
import { KELOMPOK, MASALAH_SINGKAT, MASALAH_URUT } from "@/lib/constants";
import type { MasalahKeperawatan } from "@/types";
import { cn, formatTanggal } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, buttonClasses } from "@/components/ui/Button";
import { KelompokBadge, RencanaBadge, StatusBadge } from "@/components/ui/Badge";
import { MasalahTags } from "./MasalahTags";
import { EmptyState } from "@/components/ui/EmptyState";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { PatientForm } from "./PatientForm";
import { DischargeDialog } from "./DischargeDialog";

type Filter = "semua" | Exclude<PatientStatus, "sudah_keluar">;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "dirawat", label: "Dirawat" },
  { value: "persiapan_keluar", label: "Persiapan Pulang" },
];

export function PatientList() {
  const router = useRouter();
  const { user } = useAuth();
  const { patients } = useData();

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("semua");
  const [mine, setMine] = useState(false);
  const [dpjp, setDpjp] = useState("");
  const [kelompok, setKelompok] = useState("");
  const [masalah, setMasalah] = useState<MasalahKeperawatan | "">("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | undefined>();
  const [discharging, setDischarging] = useState<Patient | null>(null);

  const active = useMemo(() => patients.filter((p) => p.status !== "sudah_keluar"), [patients]);

  const daftarDpjp = useMemo(() => Array.from(new Set(active.map((p) => p.dokter))).sort(), [active]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return active
      .filter((p) => filter === "semua" || p.status === filter)
      .filter((p) => !mine || p.perawatPJId === user?.id)
      .filter((p) => !dpjp || p.dokter === dpjp)
      .filter((p) => !kelompok || String(p.kelompok ?? 0) === kelompok)
      .filter((p) => !masalah || (p.masalahKeperawatan ?? []).includes(masalah))
      .filter(
        (p) =>
          !term ||
          p.nama.toLowerCase().includes(term) ||
          p.noRekamMedis.toLowerCase().includes(term)
      )
      .sort((a, b) => (a.kelompok ?? 99) - (b.kelompok ?? 99) || a.nama.localeCompare(b.nama, "id"));
  }, [active, filter, mine, q, dpjp, kelompok, masalah, user?.id]);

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
            className={stacked ? buttonClasses("secondary", "sm", "flex-1") : "icon-btn md:!h-8 md:!w-8"}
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
            {p.umur} th{p.kabupaten ? ` · ${p.kabupaten}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "masalah",
      header: "Masalah keperawatan",
      cell: (p) => <MasalahTags masalah={p.masalahKeperawatan} />,
      className: "hidden lg:table-cell",
    },
    { key: "kelompok", header: "Kelompok", cell: (p) => <KelompokBadge kelompok={p.kelompok} /> },
    { key: "dokter", header: "DPJP", cell: (p) => <span className="whitespace-nowrap">{p.dokter}</span> },
    {
      key: "asal",
      header: "Asal",
      cell: (p) => (p.pindahanDari ? <span className="whitespace-nowrap">{p.pindahanDari}</span> : <span className="text-ink-muted">—</span>),
      className: "hidden xl:table-cell",
    },
    { key: "masuk", header: "Masuk RSJ", cell: (p) => <span className="whitespace-nowrap">{formatTanggal(p.tanggalMasuk)}</span>, className: "hidden md:table-cell" },
    {
      key: "status",
      header: "Status",
      cell: (p) => (
        <span className="inline-flex flex-wrap items-center gap-1 whitespace-nowrap">
          <StatusBadge status={p.status} />
          <RencanaBadge rencana={p.rencanaKeluar} />
        </span>
      ),
    },
    { key: "aksi", header: "Aksi", cell: (p) => <Actions p={p} />, className: "text-right" },
  ];

  const hasFilter = q.trim() !== "" || filter !== "semua" || mine || dpjp !== "" || kelompok !== "" || masalah !== "";

  return (
    <>
      <PageHeader
        title="Data Pasien & Kelompok"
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
            placeholder="Cari nama atau no. RM…"
            aria-label="Cari pasien"
            className="input pl-9 pr-10 lg:!min-h-[40px]"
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

        <div className="flex flex-wrap items-center gap-2 lg:flex-1" role="group" aria-label="Filter status">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={cn(
                "min-h-[36px] rounded-full border px-3.5 text-sm font-medium transition-colors",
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
                "min-h-[36px] rounded-full border px-3.5 text-sm font-medium transition-colors",
                mine ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
              )}
            >
              Pasien saya
            </button>
          )}
        </div>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center" role="group" aria-label="Filter tambahan">
        <select value={dpjp} onChange={(e) => setDpjp(e.target.value)} aria-label="Filter DPJP" className="input lg:!w-44 lg:!min-h-[40px]">
          <option value="">Semua DPJP</option>
          {daftarDpjp.map((d) => (
            <option key={d} value={d}>
              DPJP {d}
            </option>
          ))}
        </select>
        <select value={kelompok} onChange={(e) => setKelompok(e.target.value)} aria-label="Filter kelompok" className="input lg:!w-44 lg:!min-h-[40px]">
          <option value="">Semua kelompok</option>
          {KELOMPOK.map((k) => (
            <option key={k} value={String(k)}>
              Kelompok {k}
            </option>
          ))}
          <option value="0">Belum ada kelompok</option>
        </select>
        <select
          value={masalah}
          onChange={(e) => setMasalah(e.target.value as MasalahKeperawatan | "")}
          aria-label="Filter masalah keperawatan"
          className="input col-span-2 sm:col-span-1 lg:!w-56 lg:!min-h-[40px]"
        >
          <option value="">Semua masalah keperawatan</option>
          {MASALAH_URUT.map((m) => (
            <option key={m} value={m}>
              {MASALAH_SINGKAT[m]}
            </option>
          ))}
        </select>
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
                  setDpjp("");
                  setKelompok("");
                  setMasalah("");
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
            compact
            mobileCard={(p) => (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {p.nama} <span className="text-xs font-normal text-ink-muted">{p.umur} th</span>
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {p.noRekamMedis} · DPJP {p.dokter}
                    {p.kelompok ? ` · Kel. ${p.kelompok}` : ""}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="shrink-0">
                      <StatusBadge status={p.status} />
                    </span>
                    <span className="min-w-0 truncate text-xs">
                      <MasalahTags masalah={p.masalahKeperawatan} empty="Masalah belum diisi" />
                    </span>
                  </div>
                </div>
                <Actions p={p} />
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
