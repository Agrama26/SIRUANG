"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Patient } from "@/types";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { JENIS_KELUAR_PANJANG, RUANG_SARAN } from "@/lib/constants";
import { dischargeSchema, type DischargeInput } from "@/lib/validations/discharge";
import { sleep, todayStr } from "@/lib/utils";
import { startDate } from "@/lib/ward";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/FormField";

interface Props {
  patient: Patient | null;
  onClose: () => void;
  onDone?: () => void;
}

/** Pasien keluar: status menjadi Sudah Keluar dan data dipindahkan ke Riwayat Pasien (tidak dihapus). */
export function DischargeDialog(props: Props) {
  // Dipasang hanya saat terbuka agar isian selalu segar.
  if (!props.patient) return null;
  return <DischargeForm {...props} patient={props.patient} />;
}

function DischargeForm({ patient, onClose, onDone }: Props & { patient: Patient }) {
  const { dischargePatient } = useData();
  const toast = useToast();
  const mulai = startDate(patient);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DischargeInput>({
    resolver: zodResolver(dischargeSchema),
    defaultValues: { jenisKeluar: undefined, tanggalKeluar: todayStr(), tujuanPindah: "", keterangan: "" },
  });
  const dipindahkan = watch("jenisKeluar") === "dipindahkan";

  const onSubmit = async (values: DischargeInput) => {
    if (values.tanggalKeluar < mulai) {
      setError("tanggalKeluar", { message: "Tanggal keluar tidak boleh sebelum pasien masuk ruangan" });
      return;
    }
    await sleep(300);
    try {
      await dischargePatient(patient.id, values);
      toast.success(`${patient.nama} dicatat keluar dan dipindahkan ke Riwayat Pasien.`);
      onClose();
      onDone?.();
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title="Pasien keluar"
      description={`${patient.nama} · ${patient.noRekamMedis}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button type="submit" form="discharge-form" loading={isSubmitting}>
            Simpan keluar
          </Button>
        </>
      }
    >
      <form id="discharge-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Keterangan keluar" required error={errors.jenisKeluar?.message}>
          <Select defaultValue="" {...register("jenisKeluar")}>
            <option value="">Pilih…</option>
            {(Object.keys(JENIS_KELUAR_PANJANG) as (keyof typeof JENIS_KELUAR_PANJANG)[]).map((k) => (
              <option key={k} value={k}>
                {JENIS_KELUAR_PANJANG[k]}
              </option>
            ))}
          </Select>
        </Field>
        {dipindahkan && (
          <Field label="Dipindahkan ke" required error={errors.tujuanPindah?.message} hint="Ruang tujuan, mis. Serune, Melur, Asoka, Kuta Malaka. Untuk rumah sakit lain tulis diawali RS.">
            <Input list="ruang-tujuan" autoComplete="off" {...register("tujuanPindah")} />
            <datalist id="ruang-tujuan">
              {RUANG_SARAN.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </Field>
        )}
        <Field label="Tanggal keluar" required error={errors.tanggalKeluar?.message}>
          <Input type="date" min={mulai} max={todayStr()} {...register("tanggalKeluar")} />
        </Field>
        <Field label="Keterangan" error={errors.keterangan?.message} hint="Opsional, mis. info SKU pasien dropping atau kontak keluarga penjemput.">
          <Textarea rows={3} {...register("keterangan")} />
        </Field>
        <p className="rounded-lg bg-brand-soft px-3 py-2.5 text-xs text-brand-dark">
          Data dan laporan pasien tidak dihapus. Pasien dipindahkan ke Riwayat Pasien dan hari keluar tidak dihitung sebagai hari rawat.
        </p>
      </form>
    </Drawer>
  );
}
