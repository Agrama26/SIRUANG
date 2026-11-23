import { PageHeader } from "@/components/layout/PageHeader";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { UserManagement } from "@/components/settings/UserManagement";

export default function PengaturanPage() {
  return (
    <>
      <PageHeader title="Pengaturan Akun" description="Kelola profil dan keamanan akun Anda." />
      <ProfileForm />
      <UserManagement />
    </>
  );
}
