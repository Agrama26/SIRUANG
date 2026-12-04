"use client";

import { Copy } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { DailyReport, Patient, Shift } from "@/types";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { reportSchema, type ReportInput } from "@/lib/validations/report";
import { SHIFT_LABEL } from "@/lib/constants";
import { formatTanggalPanjang, sleep } from "@/lib/utils";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/FormField";

interface Props {
  open: boolean;
  onClose: () => void;
  patient: Patient | null;
  tanggal: string;
  shift: Shift;
  /** Laporan yang sudah ada untuk pasien + tanggal + shift ini (mode edit). */
  report?: DailyReport;
  /** Catatan shift sebelumnya, untuk disalin (catatan rawatan sering berlanjut antar shift). */
  previous?: { label: string; catatan: string };
}

/** Form laporan rawatan: satu catatan bebas per pasien, tanggal, dan shift. */
export function ReportForm(props: Props) {
  // Dipasang hanya saat terbuka: nilai awal selalu segar dan tidak ada sisa laporan pasien lain.
  if (!props.open || !props.patient) return null;
  return <ReportFormInner {...props} patient={props.patient} />;
}

function ReportFormInner({ onClose, patient, tanggal, shift, report, previous }: Props & { patient: Patient }) {
  const { saveReport } = useData();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ReportInput>({
    resolver: zodResolver(reportSchema),
    defaultValues: { patientId: patient.id, tanggal, shift, catatan: report?.catatan ?? "" },
  });

  const kosong = (watch("catatan") ?? "").trim() === "";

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
      title={report ? "Ubah Laporan Rawatan" : "Isi Laporan Rawatan"}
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

        <Field
          label="Catatan rawatan"
          required
          error={errors.catatan?.message}
          hint="Tulis kondisi, tindakan, terapi, atau pesan untuk shift berikutnya."
          extra={
            previous && kosong ? (
              <button
                type="button"
                onClick={() => setValue("catatan", previous.catatan, { shouldValidate: true, shouldDirty: true })}
                className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink-muted hover:border-brand hover:bg-brand-soft hover:text-brand-dark"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden /> Salin dari {previous.label}
              </button>
            ) : undefined
          }
        >
          <Textarea rows={8} placeholder="Contoh: Inj. Haloperidol 1 amp K/P IM jika TD > 100/60 mmHg" {...register("catatan")} />
        </Field>
      </form>
    </Drawer>
  );
}
