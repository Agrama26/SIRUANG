"use client";

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Patient } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { patientSchema, type PatientInput } from "@/lib/validations/patient";
import { JAMINAN_OPSI, KELOMPOK, KETERGANTUNGAN_LABEL, MASALAH_LABEL, MASALAH_SINGKAT, MASALAH_URUT, RENCANA_KELUAR_LABEL, RUANG_SARAN } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { isoToDateStr, sleep, todayStr } from "@/lib/utils";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/FormField";

function toDefaults(patient?: Patient) {
  if (patient) {
    return {
      noRekamMedis: patient.noRekamMedis,
      nama: patient.nama,
      umur: patient.umur,
      desa: patient.desa ?? "",
      kecamatan: patient.kecamatan ?? "",
      kabupaten: patient.kabupaten ?? "",
      dokter: patient.dokter,
      jaminan: patient.jaminan ?? "",
      kelompok: patient.kelompok ? String(patient.kelompok) : "",
      tanggalMasuk: isoToDateStr(patient.tanggalMasuk),
      pindahanDari: patient.pindahanDari ?? "",
      tanggalPindah: patient.tanggalPindah ?? "",
      masalahKeperawatan: patient.masalahKeperawatan ?? [],
      ketergantungan: patient.ketergantungan ?? "",
      status: patient.status,
      rencanaKeluar: patient.rencanaKeluar ?? "",
      perawatPJId: patient.perawatPJId ?? "",
    };
  }
  return {
    noRekamMedis: "",
    nama: "",
    umur: undefined,
    desa: "",
    kecamatan: "",
    kabupaten: "",
    dokter: "",
    jaminan: "BPJS",
    kelompok: "",
    tanggalMasuk: todayStr(),
    pindahanDari: "",
    tanggalPindah: "",
    masalahKeperawatan: [],
    ketergantungan: "",
    status: "dirawat" as const,
    rencanaKeluar: "",
    perawatPJId: "",
  };
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Jika diisi, form dalam mode edit. */
  patient?: Patient;
}

export function PatientForm(props: Props) {
  // Dipasang hanya saat terbuka: nilai awal selalu segar dan tidak ada sisa data pasien lain.
  if (!props.open) return null;
  return <PatientFormInner {...props} />;
}

function PatientFormInner({ open, onClose, patient }: Props) {
  const { user } = useAuth();
  const { patients, users, addPatient, updatePatient } = useData();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PatientInput>({
    resolver: zodResolver(patientSchema),
    defaultValues: toDefaults(patient) as Partial<PatientInput>,
  });

  const doctors = useMemo(() => Array.from(new Set(patients.map((p) => p.dokter))).sort(), [patients]);
  const ruangAsal = useMemo(
    () => Array.from(new Set([...RUANG_SARAN, ...patients.map((p) => p.pindahanDari).filter((v): v is string => Boolean(v))])).sort(),
    [patients]
  );
  const nurses = useMemo(() => users.filter((u) => u.role === "perawat" && u.aktif), [users]);
  const isEdit = Boolean(patient);
  const pindahan = (watch("pindahanDari") ?? "").trim() !== "";
  const status = watch("status");
  const jaminan = watch("jaminan") ?? "";
  const jaminanLain = jaminan !== "" && !(JAMINAN_OPSI as readonly string[]).includes(jaminan);
  const masalah = watch("masalahKeperawatan") ?? [];
  const toggleMasalah = (m: (typeof MASALAH_URUT)[number]) => {
    const next = masalah.includes(m) ? masalah.filter((x) => x !== m) : [...masalah, m];
    setValue("masalahKeperawatan", next, { shouldDirty: true });
  };

  const onSubmit = async (values: PatientInput) => {
    const dup = patients.some(
      (p) => p.noRekamMedis.toLowerCase() === values.noRekamMedis.trim().toLowerCase() && p.id !== patient?.id
    );
    if (dup) {
      setError("noRekamMedis", { message: "No. rekam medis sudah terdaftar" });
      return;
    }
    await sleep(300);
    try {
      if (patient) {
        const changed = await updatePatient(patient.id, values);
        if (changed === 0) toast.info("Tidak ada perubahan data.");
        else toast.success("Data pasien berhasil diperbarui.");
      } else {
        const created = await addPatient(values);
        toast.success(`Pasien ${created.nama} berhasil ditambahkan.`);
      }
      onClose();
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit Data Pasien" : "Tambah Pasien Baru"}
      description={isEdit ? patient?.nama : "Isi data pasien sesuai rekapitulasi pasien ruangan."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button type="submit" form="patient-form" loading={isSubmitting}>
            {isEdit ? "Simpan Perubahan" : "Simpan Pasien"}
          </Button>
        </>
      }
    >
      <form id="patient-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="No. Rekam Medis" required error={errors.noRekamMedis?.message}>
          <Input placeholder="mis. 26448" {...register("noRekamMedis")} />
        </Field>
        <Field label="Tanggal Masuk RSJ" required error={errors.tanggalMasuk?.message}>
          <Input type="date" max={todayStr()} {...register("tanggalMasuk")} />
        </Field>
        <Field label="Nama Pasien" required error={errors.nama?.message} className="sm:col-span-2">
          <Input autoComplete="off" {...register("nama")} />
          <span className="mt-1 block text-xs text-ink-muted">Keterangan khusus boleh ditulis di nama, mis. Mr. X, (Pasung), (BKO), atau (Rubama).</span>
        </Field>
        <Field label="Umur (tahun)" required error={errors.umur?.message}>
          <Input type="number" inputMode="numeric" min={0} max={120} {...register("umur", { valueAsNumber: true })} />
        </Field>
        <Field label="DPJP" required error={errors.dokter?.message} hint="Dokter penanggung jawab pelayanan, mis. FA atau DS.">
          <Input list="daftar-dokter" autoComplete="off" {...register("dokter")} />
          <datalist id="daftar-dokter">
            {doctors.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>

        <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
          <legend className="label">Alamat</legend>
          <Field label="Desa" error={errors.desa?.message}>
            <Input autoComplete="off" {...register("desa")} />
          </Field>
          <Field label="Kecamatan" error={errors.kecamatan?.message}>
            <Input autoComplete="off" {...register("kecamatan")} />
          </Field>
          <Field label="Kabupaten / Kota" error={errors.kabupaten?.message}>
            <Input autoComplete="off" {...register("kabupaten")} />
          </Field>
        </fieldset>

        <Field label="Jenis jaminan" error={errors.jaminan?.message}>
          <Select {...register("jaminan")}>
            {JAMINAN_OPSI.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
            {jaminanLain && <option value={jaminan}>{jaminan}</option>}
          </Select>
        </Field>
        <Field label="Kelompok perawatan" error={errors.kelompok?.message}>
          <Select {...register("kelompok")}>
            <option value="">Belum ada kelompok</option>
            {KELOMPOK.map((k) => (
              <option key={k} value={String(k)}>
                Kelompok {k}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status" required error={errors.status?.message}>
          <Select {...register("status")}>
            <option value="dirawat">Dirawat</option>
            <option value="persiapan_keluar">Persiapan Pulang</option>
          </Select>
        </Field>
        {status === "persiapan_keluar" && (
          <Field label="Rencana pulang" required error={errors.rencanaKeluar?.message}>
            <Select {...register("rencanaKeluar")}>
              <option value="">Pilih…</option>
              {(Object.keys(RENCANA_KELUAR_LABEL) as (keyof typeof RENCANA_KELUAR_LABEL)[]).map((k) => (
                <option key={k} value={k}>
                  {RENCANA_KELUAR_LABEL[k]}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <Field label="Pindahan dari ruang" error={errors.pindahanDari?.message} hint="Kosongkan bila pasien langsung masuk ke ruangan ini.">
          <Input list="daftar-ruang" autoComplete="off" placeholder="mis. SERUNE, MELUR, ASOKA" {...register("pindahanDari")} />
          <datalist id="daftar-ruang">
            {ruangAsal.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Tanggal pindah" required={pindahan} error={errors.tanggalPindah?.message}>
          <Input type="date" max={todayStr()} disabled={!pindahan} {...register("tanggalPindah")} />
        </Field>

        <fieldset className="sm:col-span-2">
          <legend className="label">Masalah keperawatan</legend>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Masalah keperawatan (boleh lebih dari satu)">
            {MASALAH_URUT.map((m) => {
              const on = masalah.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleMasalah(m)}
                  aria-pressed={on}
                  title={MASALAH_LABEL[m]}
                  className={cn(
                    "min-h-[40px] rounded-full border px-3.5 text-sm font-medium transition-colors",
                    on ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface text-ink-muted hover:bg-slate-50"
                  )}
                >
                  {MASALAH_SINGKAT[m]}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-ink-muted">Pilih satu atau lebih. PK/RPK, Halusinasi, HDR, ISOS, Waham, RBD, DPD.</p>
        </fieldset>
        <Field label="Tingkat ketergantungan" error={errors.ketergantungan?.message}>
          <Select {...register("ketergantungan")}>
            <option value="">Belum diisi</option>
            {(Object.keys(KETERGANTUNGAN_LABEL) as (keyof typeof KETERGANTUNGAN_LABEL)[]).map((k) => (
              <option key={k} value={k}>
                {KETERGANTUNGAN_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        {user?.role === "admin" && (
          <Field
            label="Perawat Penanggung Jawab"
            className="sm:col-span-2"
            hint="Perawat hanya dapat mengubah data pasien yang menjadi tanggung jawabnya."
          >
            <Select {...register("perawatPJId")}>
              <option value="">Belum ditentukan</option>
              {nurses.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.nama}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {user?.role === "perawat" && !isEdit && (
          <p className="rounded-lg bg-brand-soft px-3 py-2.5 text-xs text-brand-dark sm:col-span-2">
            Anda akan tercatat sebagai perawat penanggung jawab pasien ini.
          </p>
        )}
      </form>
    </Drawer>
  );
}
