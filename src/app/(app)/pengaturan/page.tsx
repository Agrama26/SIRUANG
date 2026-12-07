import { PageHeader } from "@/components/layout/PageHeader";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { UserManagement } from "@/components/settings/UserManagement";

export default function PengaturanPage() {
  return (
    <>
      <PageHeader title="Manajemen Akun" description="Kelola profil dan keamanan akun Anda. Kepala ruangan juga dapat mengelola akun perawat." />
      <ProfileForm />
      <UserManagement />
    </>
  );
}
