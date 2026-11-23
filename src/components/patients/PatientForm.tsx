"use client";

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Patient } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { patientSchema, type PatientInput } from "@/lib/validations/patient";
import { isoToDateStr, sleep, todayStr } from "@/lib/utils";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/FormField";

function toDefaults(patient?: Patient) {
  if (patient) {
    return {
      noRekamMedis: patient.noRekamMedis,
      nama: patient.nama,
      jenisKelamin: patient.jenisKelamin,
      umur: patient.umur,
      tanggalMasuk: isoToDateStr(patient.tanggalMasuk),
      diagnosis: patient.diagnosis,
      dokter: patient.dokter,
      kamar: patient.kamar,
      status: patient.status,
      perawatPJId: patient.perawatPJId ?? "",
    };
  }
  return {
    noRekamMedis: "",
    nama: "",
    jenisKelamin: undefined,
    umur: undefined,
    tanggalMasuk: todayStr(),
    diagnosis: "",
    dokter: "",
    kamar: "",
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
    formState: { errors, isSubmitting },
  } = useForm<PatientInput>({ resolver: zodResolver(patientSchema), defaultValues: toDefaults(patient) });

  const doctors = useMemo(() => Array.from(new Set(patients.map((p) => p.dokter))).sort(), [patients]);
  const nurses = useMemo(() => users.filter((u) => u.role === "perawat" && u.aktif), [users]);
  const isEdit = Boolean(patient);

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
      description={isEdit ? patient?.nama : "Isi data pasien yang baru masuk ke ruangan."}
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
          <Input placeholder="RM-2026-0110" {...register("noRekamMedis")} />
        </Field>
        <Field label="Tanggal Masuk" required error={errors.tanggalMasuk?.message}>
          <Input type="date" max={todayStr()} {...register("tanggalMasuk")} />
        </Field>
        <Field label="Nama Pasien" required error={errors.nama?.message} className="sm:col-span-2">
          <Input autoComplete="off" {...register("nama")} />
        </Field>
        <Field label="Jenis Kelamin" required error={errors.jenisKelamin?.message}>
          <Select defaultValue="" {...register("jenisKelamin")}>
            <option value="">Pilih…</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </Select>
        </Field>
        <Field label="Umur (tahun)" required error={errors.umur?.message}>
          <Input type="number" inputMode="numeric" min={0} max={120} {...register("umur", { valueAsNumber: true })} />
        </Field>
        <Field label="Diagnosis Medis" required error={errors.diagnosis?.message} className="sm:col-span-2">
          <Input {...register("diagnosis")} />
        </Field>
        <Field label="Dokter Penanggung Jawab" required error={errors.dokter?.message} className="sm:col-span-2">
          <Input list="daftar-dokter" placeholder="dr. …, Sp.KJ" {...register("dokter")} />
          <datalist id="daftar-dokter">
            {doctors.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
        <Field label="Kamar / Tempat Tidur" required error={errors.kamar?.message}>
          <Input placeholder="Melati 01-A" {...register("kamar")} />
        </Field>
        <Field label="Status" required error={errors.status?.message}>
          <Select {...register("status")}>
            <option value="dirawat">Dirawat</option>
            <option value="persiapan_keluar">Persiapan Keluar</option>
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
