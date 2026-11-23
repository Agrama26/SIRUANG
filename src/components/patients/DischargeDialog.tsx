"use client";

import { useState } from "react";
import type { Patient } from "@/types";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { sleep } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/** Konfirmasi discharge: status menjadi Sudah Keluar dan data dipindahkan ke Riwayat Pasien (tidak dihapus). */
export function DischargeDialog({
  patient,
  onClose,
  onDone,
}: {
  patient: Patient | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { dischargePatient } = useData();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const confirm = async () => {
    if (!patient) return;
    setLoading(true);
    await sleep(300);
    try {
      await dischargePatient(patient.id);
      toast.success(`${patient.nama} telah dipulangkan dan dipindahkan ke Riwayat Pasien.`);
      onClose();
      onDone?.();
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ConfirmDialog
      open={Boolean(patient)}
      title="Pulangkan pasien?"
      description={
        patient && (
          <>
            <span className="font-medium text-ink">{patient.nama}</span> ({patient.noRekamMedis}) akan ditandai sudah
            keluar. Seluruh data dan laporan tetap tersimpan serta dapat dilihat di Riwayat Pasien.
          </>
        )
      }
      confirmLabel="Ya, pulangkan"
      loading={loading}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
