"use client";

import type { Patient, User } from "@/types";
import { KATEGORI_AUDIT_LABEL, type KategoriAudit } from "@/lib/audit";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/FormField";

export interface AuditFilterState {
  userId: string;
  patientId: string;
  kategori: "" | KategoriAudit;
  from: string;
  to: string;
}

export const EMPTY_AUDIT_FILTER: AuditFilterState = { userId: "", patientId: "", kategori: "", from: "", to: "" };

export function AuditFilters({
  value,
  onChange,
  users,
  patients,
}: {
  value: AuditFilterState;
  onChange: (v: AuditFilterState) => void;
  users: User[];
  patients: Patient[];
}) {
  const set = <K extends keyof AuditFilterState>(k: K, v: AuditFilterState[K]) => onChange({ ...value, [k]: v });
  const dirty = Object.values(value).some(Boolean);

  return (
    <div className="card mb-4 grid grid-cols-2 gap-3 p-3 sm:p-4 lg:grid-cols-6">
      <Field label="Pengguna" className="col-span-2 sm:col-span-1">
        <Select value={value.userId} onChange={(e) => set("userId", e.target.value)}>
          <option value="">Semua pengguna</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nama}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Pasien / No. RM" className="col-span-2 sm:col-span-1">
        <Select value={value.patientId} onChange={(e) => set("patientId", e.target.value)}>
          <option value="">Semua pasien</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nama} · {p.noRekamMedis}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Jenis aktivitas" className="col-span-2 sm:col-span-1">
        <Select value={value.kategori} onChange={(e) => set("kategori", e.target.value as AuditFilterState["kategori"])}>
          <option value="">Semua aktivitas</option>
          {(Object.keys(KATEGORI_AUDIT_LABEL) as KategoriAudit[]).map((a) => (
            <option key={a} value={a}>
              {KATEGORI_AUDIT_LABEL[a]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Dari tanggal">
        <Input type="date" value={value.from} max={value.to || undefined} onChange={(e) => set("from", e.target.value)} />
      </Field>
      <Field label="Sampai tanggal">
        <Input type="date" value={value.to} min={value.from || undefined} onChange={(e) => set("to", e.target.value)} />
      </Field>
      <div className="col-span-2 flex items-end sm:col-span-1">
        <Button variant="secondary" className="w-full" disabled={!dirty} onClick={() => onChange(EMPTY_AUDIT_FILTER)}>
          Reset filter
        </Button>
      </div>
    </div>
  );
}
