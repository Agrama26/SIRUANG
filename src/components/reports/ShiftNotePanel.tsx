"use client";

import { useState } from "react";
import { Save, Users } from "lucide-react";
import type { Shift, ShiftNote } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { canWriteShiftNote } from "@/lib/permissions";
import { SHIFTS, SHIFT_LABEL } from "@/lib/constants";
import { formatWaktu, sleep } from "@/lib/utils";
import type { RingkasanShift } from "@/lib/ward";
import { Button } from "@/components/ui/Button";
import { SHIFT_ICON } from "./ReportTimeline";

interface Props {
  date: string;
  sensus: Record<Shift, RingkasanShift>;
}

/** Rekap sensus per shift + tim dinas + catatan operan ruangan untuk satu tanggal. */
export function ShiftNotePanel({ date, sensus }: Props) {
  const { shiftNotes } = useData();
  return (
    <section aria-label="Rekap sensus dan tim dinas per shift" className="mb-4">
      <h2 className="mb-2 text-sm font-semibold">Rekap Sensus, Tim Dinas & Catatan Operan</h2>
      <div className="grid gap-3 lg:grid-cols-3">
        {SHIFTS.map((s) => {
          const note = shiftNotes.find((n) => n.tanggal === date && n.shift === s.value);
          return <ShiftCard key={`${s.value}-${date}-${note?.id ?? "baru"}-${note?.updatedAt ?? note?.createdAt ?? ""}`} date={date} shift={s.value} note={note} sensus={sensus[s.value]} />;
        })}
      </div>
    </section>
  );
}

function ShiftCard({ date, shift, note, sensus }: { date: string; shift: Shift; note?: ShiftNote; sensus: RingkasanShift }) {
  const { user } = useAuth();
  const { saveShiftNote, users } = useData();
  const toast = useToast();
  const [tim, setTim] = useState(note?.timDinas ?? "");
  const [catatan, setCatatan] = useState(note?.catatan ?? "");
  const [saving, setSaving] = useState(false);
  const Icon = SHIFT_ICON[shift];
  const can = canWriteShiftNote(user, date);
  const dirty = tim.trim() !== (note?.timDinas ?? "") || catatan.trim() !== (note?.catatan ?? "");
  const keluar = sensus.dropping + sensus.dijemput + sensus.pulangPaksa;
  const pengisi = note ? users.find((u) => u.id === note.perawatId)?.nama : undefined;

  const baris: [string, number][] = [
    ["Awal shift", sensus.awalShift],
    ["Pindahan masuk", sensus.pindahan],
    ["Dipindahkan", sensus.dipindahkan],
    ["Keluar", keluar],
    ["Meninggal", sensus.meninggal],
  ];

  const save = async () => {
    setSaving(true);
    await sleep(250);
    try {
      await saveShiftNote({ tanggal: date, shift, timDinas: tim, catatan });
      toast.success(`Catatan operan ${SHIFT_LABEL[shift].toLowerCase()} disimpan.`);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="card flex flex-col gap-3 p-3 sm:p-4" aria-label={`Operan ${SHIFT_LABEL[shift]}`}>
      <header className="flex items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
          <Icon className="h-4 w-4" aria-hidden /> {SHIFT_LABEL[shift]}
        </h3>
        <span className="text-xs text-ink-muted">{SHIFTS.find((x) => x.value === shift)?.jam}</span>
      </header>

      <dl className="grid grid-cols-5 gap-1 text-center">
        {baris.map(([k, v]) => (
          <div key={k} className="rounded-md bg-slate-50 px-1 py-1.5">
            <dd className="text-base font-semibold leading-none">{v}</dd>
            <dt className="mt-1 text-[10px] leading-tight text-ink-muted">{k}</dt>
          </div>
        ))}
      </dl>
      <p className="-mt-1 rounded-md bg-brand-soft px-2 py-1 text-center text-xs font-medium text-brand-dark">
        Pasien akhir shift: {sensus.akhirShift}
      </p>

      <label className="block">
        <span className="label inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5" aria-hidden /> Tim dinas (D/{shift === "pagi" ? "P" : shift === "siang" ? "S" : "M"})
        </span>
        <input
          className="input"
          value={tim}
          onChange={(e) => setTim(e.target.value)}
          disabled={!can}
          maxLength={300}
          placeholder="Nama perawat dinas"
          aria-label={`Tim dinas ${SHIFT_LABEL[shift]}`}
        />
      </label>
      <label className="block">
        <span className="label">Catatan operan ruangan (Note)</span>
        <textarea
          className="input resize-y"
          rows={3}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          disabled={!can}
          maxLength={2000}
          placeholder="Mis. info SEP, jadwal konsul DPJP, cetak SKU, kontak keluarga penjemput"
          aria-label={`Catatan operan ${SHIFT_LABEL[shift]}`}
        />
      </label>

      <footer className="mt-auto flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[11px] text-ink-muted">
          {note ? `${pengisi ?? "—"} · ${formatWaktu(note.updatedAt ?? note.createdAt)}` : "Belum diisi"}
        </p>
        {can && (
          <Button size="sm" onClick={save} loading={saving} disabled={!dirty || (!tim.trim() && !catatan.trim())}>
            <Save className="h-4 w-4" aria-hidden /> Simpan
          </Button>
        )}
      </footer>
    </article>
  );
}
