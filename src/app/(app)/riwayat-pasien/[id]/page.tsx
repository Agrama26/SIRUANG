import { PatientDetail } from "@/components/patients/PatientDetail";

export default function DetailRiwayatPage({ params }: { params: { id: string } }) {
  return <PatientDetail patientId={params.id} backHref="/riwayat-pasien" />;
}
