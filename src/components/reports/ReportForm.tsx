"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { DailyReport, Patient, Shift } from "@/types";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { reportSchema, type ReportInput } from "@/lib/validations/report";
import { KONDISI_CEPAT, PERKEMBANGAN_CEPAT, SHIFT_LABEL } from "@/lib/constants";
import { formatTanggalPanjang, sleep } from "@/lib/utils";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/FormField";

function QuickPicks({ options, onPick }: { options: string[]; onPick: (v: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onPick(o)}
          className="min-h-[32px] rounded-full border border-line px-3 text-xs text-ink-muted hover:border-brand hover:bg-brand-soft hover:text-brand-dark"
        >
          {o}
        </button>
      ))}
    </div>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  patient: Patient | null;
  tanggal: string;
  shift: Shift;
  /** Laporan yang sudah ada untuk pasien + tanggal + shift ini (mode edit). */
  report?: DailyReport;
}

/** Form laporan cepat. Satu laporan per pasien, tanggal, dan shift. */
export function ReportForm(props: Props) {
  // Dipasang hanya saat terbuka: nilai awal selalu segar dan tidak ada sisa laporan pasien lain.
  if (!props.open || !props.patient) return null;
  return <ReportFormInner {...props} patient={props.patient} />;
}

function ReportFormInner({ onClose, patient, tanggal, shift, report }: Props & { patient: Patient }) {
  const { saveReport } = useData();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ReportInput>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      patientId: patient.id,
      tanggal,
      shift,
      kondisi: report?.kondisi ?? "",
      keluhan: report?.keluhan ?? "",
      tindakan: report?.tindakan ?? "",
      perkembangan: report?.perkembangan ?? "",
      catatan: report?.catatan ?? "",
    },
  });

  const pick = (field: "kondisi" | "perkembangan") => (v: string) =>
    setValue(field, v, { shouldValidate: true, shouldDirty: true });

  const onSubmit = async (values: ReportInput) => {
    await sleep(300);
    try {
      const before = report;
      const saved = await saveReport(values);
      if (before && saved === before) toast.info("Tidak ada perubahan laporan.");
      else toast.success(before ? "Laporan berhasil diperbarui." : "Laporan berhasil disimpan.");
      onClose();
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={report ? "Ubah Laporan" : "Isi Laporan"}
      description={`${patient.nama} · ${SHIFT_LABEL[shift]} · ${formatTanggalPanjang(tanggal)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button type="submit" form="report-form" loading={isSubmitting}>
            {report ? "Simpan Perubahan" : "Simpan Laporan"}
          </Button>
        </>
      }
    >
      <form id="report-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <input type="hidden" {...register("patientId")} />
        <input type="hidden" {...register("tanggal")} />
        <input type="hidden" {...register("shift")} />

        <Field label="Kondisi pasien" required error={errors.kondisi?.message} extra={<QuickPicks options={KONDISI_CEPAT} onPick={pick("kondisi")} />}>
          <Textarea rows={2} placeholder="Contoh: Tenang, kooperatif" {...register("kondisi")} />
        </Field>
        <Field label="Keluhan pasien" required error={errors.keluhan?.message}>
          <Textarea rows={2} placeholder="Keluhan yang disampaikan atau terlihat selama shift" {...register("keluhan")} />
        </Field>
        <Field label="Tindakan / perawatan yang dilakukan" required error={errors.tindakan?.message}>
          <Textarea rows={3} {...register("tindakan")} />
        </Field>
        <Field
          label="Perkembangan kondisi"
          required
          error={errors.perkembangan?.message}
          extra={<QuickPicks options={PERKEMBANGAN_CEPAT} onPick={pick("perkembangan")} />}
        >
          <Textarea rows={2} {...register("perkembangan")} />
        </Field>
        <Field label="Catatan tambahan" hint="Opsional" error={errors.catatan?.message}>
          <Textarea rows={2} {...register("catatan")} />
        </Field>
      </form>
    </Drawer>
  );
}
