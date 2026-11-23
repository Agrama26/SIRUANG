"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { passwordSchema, profileSchema, type PasswordInput, type ProfileInput } from "@/lib/validations/user";
import { ROLE_LABEL } from "@/lib/constants";
import { sleep } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/FormField";

/** Profil dan ganti password untuk akun yang sedang login. */
export function ProfileForm() {
  const { user } = useAuth();
  const { updateUser, changePassword } = useData();
  const toast = useToast();

  const profile = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    values: { nama: user?.nama ?? "" },
  });
  const pw = useForm<PasswordInput>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: "", next: "", confirm: "" },
  });

  if (!user) return null;

  const saveProfile = async (v: ProfileInput) => {
    await sleep(250);
    try {
      const n = await updateUser(user.id, { nama: v.nama });
      if (n === 0) toast.info("Tidak ada perubahan.");
      else toast.success("Profil berhasil diperbarui.");
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const savePassword = async (v: PasswordInput) => {
    await sleep(250);
    try {
      await changePassword(v.current, v.next);
      toast.success("Password berhasil diganti.");
      pw.reset();
    } catch (e) {
      const m = errMessage(e);
      pw.setError("current", { message: m });
      toast.error(m);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form onSubmit={profile.handleSubmit(saveProfile)} noValidate className="card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-semibold">Profil</h2>
          <p className="text-sm text-ink-muted">Nama Anda tampil pada laporan dan catatan aktivitas.</p>
        </div>
        <Field label="Nama lengkap" required error={profile.formState.errors.nama?.message}>
          <Input autoComplete="name" {...profile.register("nama")} />
        </Field>
        <Field label="Email">
          <Input value={user.email} disabled readOnly />
        </Field>
        <Field label="Role">
          <Input value={ROLE_LABEL[user.role]} disabled readOnly />
        </Field>
        <Button type="submit" loading={profile.formState.isSubmitting}>
          Simpan profil
        </Button>
      </form>

      <form onSubmit={pw.handleSubmit(savePassword)} noValidate className="card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-semibold">Ganti password</h2>
          <p className="text-sm text-ink-muted">Gunakan password yang tidak dibagikan kepada siapa pun.</p>
        </div>
        <Field label="Password saat ini" required error={pw.formState.errors.current?.message}>
          <Input type="password" autoComplete="current-password" {...pw.register("current")} />
        </Field>
        <Field label="Password baru" required error={pw.formState.errors.next?.message}>
          <Input type="password" autoComplete="new-password" {...pw.register("next")} />
        </Field>
        <Field label="Konfirmasi password baru" required error={pw.formState.errors.confirm?.message}>
          <Input type="password" autoComplete="new-password" {...pw.register("confirm")} />
        </Field>
        <Button type="submit" loading={pw.formState.isSubmitting}>
          Ganti password
        </Button>
      </form>
    </div>
  );
}
