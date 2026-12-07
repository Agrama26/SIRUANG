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
import { Field, Input, Textarea } from "@/components/ui/FormField";

type Previous = { label: string } & Pick<DailyReport, "kondisi" | "tandaVital" | "terapi" | "tindakLanjut">;

interface Props {
  open: boolean;
  onClose: () => void;
  patient: Patient | null;
  tanggal: string;
  shift: Shift;
  /** Laporan yang sudah ada untuk pasien + tanggal + shift ini (mode edit). */
  report?: DailyReport;
  /** Isi shift sebelumnya, untuk disalin (kondisi pasien sering berlanjut antar shift). */
  previous?: Previous;
}

/** Form laporan perkembangan pasien: kondisi, tanda vital, terapi, tindak lanjut, dan catatan tambahan per shift. */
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
    defaultValues: {
      patientId: patient.id,
      tanggal,
      shift,
      kondisi: report?.kondisi ?? "",
      tandaVital: report?.tandaVital ?? "",
      terapi: report?.terapi ?? "",
      tindakLanjut: report?.tindakLanjut ?? "",
      catatan: report?.catatan ?? "",
    },
  });

  const semuaKosong = !["kondisi", "tandaVital", "terapi", "tindakLanjut"].some((k) => (watch(k as "kondisi") ?? "").trim() !== "");

  const salin = () => {
    if (!previous) return;
    const opt = { shouldValidate: true, shouldDirty: true };
    setValue("kondisi", previous.kondisi, opt);
    setValue("tandaVital", previous.tandaVital, opt);
    setValue("terapi", previous.terapi, opt);
    setValue("tindakLanjut", previous.tindakLanjut, opt);
  };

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
      title={report ? "Ubah Laporan Shift" : "Isi Laporan Shift"}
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

        {previous && semuaKosong && (
          <button
            type="button"
            onClick={salin}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line px-3.5 text-sm font-medium text-ink-muted hover:border-brand hover:bg-brand-soft hover:text-brand-dark"
          >
            <Copy className="h-4 w-4" aria-hidden /> Salin dari {previous.label}
          </button>
        )}

        <Field
          label="Kondisi umum & perilaku"
          required
          error={errors.kondisi?.message}
          hint="Mis. tenang, gelisah, halusinasi, risiko lari, gangguan tidur, nafsu makan."
        >
          <Textarea rows={4} placeholder="Contoh: Tenang, kooperatif, tidur cukup. Tidak ada halusinasi." {...register("kondisi")} />
        </Field>
        <Field label="Tanda vital" error={errors.tandaVital?.message} hint="TD, nadi, suhu, napas.">
          <Input autoComplete="off" placeholder="TD 120/80 mmHg, N 84 x/mnt, S 36,5 °C" {...register("tandaVital")} />
        </Field>
        <Field label="Terapi / tindakan" error={errors.terapi?.message} hint="Pemberian obat, injeksi, observasi, fiksasi.">
          <Textarea rows={3} placeholder="Contoh: Inj. Haloperidol 1 amp IM K/P bila gelisah dan TD > 100/60 mmHg." {...register("terapi")} />
        </Field>
        <Field label="Status administrasi & tindak lanjut" error={errors.tindakLanjut?.message} hint="SEP, lapor Case Manager, koordinasi PKRS, rencana konsul DPJP, calon pindah ruang.">
          <Textarea rows={3} placeholder="Contoh: SEP (-), lapor Case Manager (+). Rencana konsul DPJP hari Senin." {...register("tindakLanjut")} />
        </Field>
        <Field label="Catatan tambahan" error={errors.catatan?.message} hint="Opsional.">
          <Textarea rows={2} {...register("catatan")} />
        </Field>
      </form>
    </Drawer>
  );
}
