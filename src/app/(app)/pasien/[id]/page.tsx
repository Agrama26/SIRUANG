import { PatientDetail } from "@/components/patients/PatientDetail";

export default function DetailPasienPage({ params }: { params: { id: string } }) {
  return <PatientDetail patientId={params.id} backHref="/pasien" />;
}
