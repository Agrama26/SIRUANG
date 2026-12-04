"use client";

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Patient } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { patientSchema, type PatientInput } from "@/lib/validations/patient";
import { KETERGANTUNGAN_LABEL, MASALAH_LABEL, MASALAH_URUT } from "@/lib/constants";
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
      tanggalMasuk: isoToDateStr(patient.tanggalMasuk),
      pindahanDari: patient.pindahanDari ?? "",
      tanggalPindah: patient.tanggalPindah ?? "",
      masalahKeperawatan: patient.masalahKeperawatan ?? "",
      ketergantungan: patient.ketergantungan ?? "",
      status: patient.status,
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
    jaminan: "",
    tanggalMasuk: todayStr(),
    pindahanDari: "",
    tanggalPindah: "",
    masalahKeperawatan: "",
    ketergantungan: "",
    status: "dirawat" as const,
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
    formState: { errors, isSubmitting },
  } = useForm<PatientInput>({ resolver: zodResolver(patientSchema), defaultValues: toDefaults(patient) });

  const doctors = useMemo(() => Array.from(new Set(patients.map((p) => p.dokter))).sort(), [patients]);
  const ruangAsal = useMemo(
    () => Array.from(new Set(["SERUNE", ...patients.map((p) => p.pindahanDari).filter((v): v is string => Boolean(v))])).sort(),
    [patients]
  );
  const nurses = useMemo(() => users.filter((u) => u.role === "perawat" && u.aktif), [users]);
  const isEdit = Boolean(patient);
  const pindahan = (watch("pindahanDari") ?? "").trim() !== "";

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

        <Field label="Jaminan" error={errors.jaminan?.message} hint="Opsional, mis. BPJS atau umum.">
          <Input autoComplete="off" {...register("jaminan")} />
        </Field>
        <Field label="Status" required error={errors.status?.message}>
          <Select {...register("status")}>
            <option value="dirawat">Dirawat</option>
            <option value="persiapan_keluar">Persiapan Keluar</option>
          </Select>
        </Field>

        <Field label="Pindahan dari ruang" error={errors.pindahanDari?.message} hint="Kosongkan bila pasien langsung masuk ke ruangan ini.">
          <Input list="daftar-ruang" autoComplete="off" placeholder="mis. SERUNE" {...register("pindahanDari")} />
          <datalist id="daftar-ruang">
            {ruangAsal.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Tanggal pindah" required={pindahan} error={errors.tanggalPindah?.message}>
          <Input type="date" max={todayStr()} disabled={!pindahan} {...register("tanggalPindah")} />
        </Field>

        <Field label="Masalah keperawatan" error={errors.masalahKeperawatan?.message}>
          <Select {...register("masalahKeperawatan")}>
            <option value="">Belum diisi</option>
            {MASALAH_URUT.map((m) => (
              <option key={m} value={m}>
                {MASALAH_LABEL[m]}
              </option>
            ))}
          </Select>
        </Field>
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
