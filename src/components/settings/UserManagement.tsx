"use client";

import { useState } from "react";
import { Plus, UserCheck, UserX } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Role, User } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { errMessage, useToast } from "@/context/ToastContext";
import { newUserSchema, type NewUserInput } from "@/lib/validations/user";
import { ROLE_LABEL } from "@/lib/constants";
import { initials, sleep } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge, RoleBadge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Drawer } from "@/components/ui/Drawer";
import { Field, Input, Select } from "@/components/ui/FormField";

function AddUserDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Dipasang hanya saat terbuka agar form selalu kosong dan segar.
  if (!open) return null;
  return <AddUserForm onClose={onClose} />;
}

function AddUserForm({ onClose }: { onClose: () => void }) {
  const { addUser } = useData();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NewUserInput>({
    resolver: zodResolver(newUserSchema),
    defaultValues: { nama: "", email: "", role: "perawat", password: "" },
  });

  const onSubmit = async (v: NewUserInput) => {
    await sleep(250);
    try {
      await addUser(v);
      toast.success(`Akun ${v.nama} berhasil ditambahkan.`);
      onClose();
    } catch (e) {
      const m = errMessage(e);
      if (m.toLowerCase().includes("email")) setError("email", { message: m });
      else toast.error(m);
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title="Tambah Akun Pengguna"
      description="Berikan password awal kepada pengguna secara langsung."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button type="submit" form="user-form" loading={isSubmitting}>
            Simpan Akun
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Nama lengkap" required error={errors.nama?.message}>
          <Input {...register("nama")} />
        </Field>
        <Field label="Email" required error={errors.email?.message}>
          <Input type="email" autoComplete="off" {...register("email")} />
        </Field>
        <Field label="Role" required error={errors.role?.message}>
          <Select {...register("role")}>
            <option value="perawat">{ROLE_LABEL.perawat}</option>
            <option value="admin">{ROLE_LABEL.admin}</option>
          </Select>
        </Field>
        <Field label="Password awal" required hint="Minimal 6 karakter" error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" {...register("password")} />
        </Field>
      </form>
    </Drawer>
  );
}

/** Kelola akun (khusus kepala ruangan). */
export function UserManagement() {
  const { user: me } = useAuth();
  const { users, updateUser } = useData();
  const toast = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [toggling, setToggling] = useState<User | null>(null);

  if (me?.role !== "admin") return null;

  const changeRole = async (u: User, role: Role) => {
    try {
      const n = await updateUser(u.id, { role });
      if (n > 0) toast.success(`Role ${u.nama} diubah menjadi ${ROLE_LABEL[role]}.`);
    } catch (e) {
      toast.error(errMessage(e));
    }
  };

  const confirmToggle = async () => {
    if (!toggling) return;
    try {
      await updateUser(toggling.id, { aktif: !toggling.aktif });
      toast.success(toggling.aktif ? `Akun ${toggling.nama} dinonaktifkan.` : `Akun ${toggling.nama} diaktifkan.`);
    } catch (e) {
      toast.error(errMessage(e));
    }
    setToggling(null);
  };

  return (
    <section className="card mt-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Kelola akun pengguna</h2>
          <p className="text-sm text-ink-muted">Tambah akun, ubah role, atau nonaktifkan akun. Setiap perubahan tercatat di audit trail.</p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Tambah Akun
        </Button>
      </div>

      <ul className="mt-4 divide-y divide-line">
        {users.map((u) => {
          const self = u.id === me.id;
          return (
            <li key={u.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-dark">
                  {initials(u.nama)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {u.nama} {self && <span className="text-xs font-normal text-ink-muted">(Anda)</span>}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{u.email}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {u.aktif ? <Badge tone="green">Aktif</Badge> : <Badge tone="slate">Nonaktif</Badge>}
                {self ? (
                  <RoleBadge role={u.role} />
                ) : (
                  <Select
                    aria-label={`Role ${u.nama}`}
                    value={u.role}
                    onChange={(e) => changeRole(u, e.target.value as Role)}
                    className="!min-h-[40px] w-auto py-1"
                  >
                    <option value="perawat">{ROLE_LABEL.perawat}</option>
                    <option value="admin">{ROLE_LABEL.admin}</option>
                  </Select>
                )}
                {!self && (
                  <Button variant="secondary" size="sm" onClick={() => setToggling(u)}>
                    {u.aktif ? (
                      <>
                        <UserX className="h-4 w-4" aria-hidden /> Nonaktifkan
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-4 w-4" aria-hidden /> Aktifkan
                      </>
                    )}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <AddUserDrawer open={addOpen} onClose={() => setAddOpen(false)} />
      <ConfirmDialog
        open={toggling !== null}
        tone={toggling?.aktif ? "danger" : "brand"}
        title={toggling?.aktif ? "Nonaktifkan akun?" : "Aktifkan akun?"}
        description={
          toggling?.aktif
            ? `${toggling.nama} tidak akan bisa masuk lagi. Data dan riwayat aktivitasnya tetap tersimpan.`
            : `${toggling?.nama} akan dapat masuk kembali ke aplikasi.`
        }
        confirmLabel={toggling?.aktif ? "Ya, nonaktifkan" : "Ya, aktifkan"}
        onConfirm={confirmToggle}
        onCancel={() => setToggling(null)}
      />
    </section>
  );
}
