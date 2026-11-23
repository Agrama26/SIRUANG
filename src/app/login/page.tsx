"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ClipboardList, Eye, EyeOff, HeartPulse, ShieldCheck, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { loginSchema, type LoginInput } from "@/lib/validations/user";
import { DEMO_PASSWORD } from "@/lib/constants";
import { SUPABASE_MISCONFIGURED, USE_SUPABASE } from "@/lib/config";
import { sleep } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/FormField";
import { PageLoader } from "@/components/ui/Skeleton";

const FEATURES = [
  { icon: Users, text: "Pasien masuk dan keluar tercatat rapi" },
  { icon: ClipboardList, text: "Laporan terpisah untuk shift pagi, siang, dan malam" },
  { icon: ShieldCheck, text: "Audit trail: siapa mengubah apa, dan kapan" },
];

export default function LoginPage() {
  const router = useRouter();
  const { ready, user, login } = useAuth();
  const { users } = useData();
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  useEffect(() => {
    if (ready && user) router.replace("/dashboard");
  }, [ready, user, router]);

  if (!ready || user) return <PageLoader />;

  const onSubmit = async (values: LoginInput) => {
    setError(null);
    await sleep(400);
    const res = await login(values.email, values.password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.replace("/dashboard");
  };

  const demoAdmin = users.find((u) => u.role === "admin" && u.aktif);
  const demoNurse = users.find((u) => u.role === "perawat" && u.aktif);
  const fill = (email: string) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", DEMO_PASSWORD, { shouldValidate: true });
    setError(null);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-soft p-12 lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
            <HeartPulse className="h-6 w-6" aria-hidden />
          </span>
          <span className="text-xl font-semibold tracking-tight">SIRUANG</span>
        </div>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            Kelola pasien dan laporan ruangan dengan lebih tertib.
          </h2>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/80 text-brand-dark">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-ink-muted">Sistem Manajemen Pasien Ruangan</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
              <HeartPulse className="h-5 w-5" aria-hidden />
            </span>
            <span className="text-lg font-semibold tracking-tight">SIRUANG</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">Masuk ke akun Anda</h1>
          <p className="mt-1 text-sm text-ink-muted">Gunakan akun masing-masing agar setiap perubahan data tercatat.</p>

          {SUPABASE_MISCONFIGURED && (
            <div role="note" className="mt-5 flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>
                <span className="font-medium">Supabase belum tersambung.</span> NEXT_PUBLIC_USE_DUMMY_DATA=false, tetapi
                NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local masih kosong, sehingga aplikasi
                memakai data dummy. Isi keduanya lalu restart <code>npm run dev</code>.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            {error && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}
            <Field label="Email" error={errors.email?.message}>
              <Input type="email" autoComplete="username" placeholder="nama@siruang.id" {...register("email")} />
            </Field>
            <Field label="Password" error={errors.password?.message}>
              <div className="relative">
                <Input
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  className="pr-12"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink-muted"
                  aria-label={showPw ? "Sembunyikan password" : "Tampilkan password"}
                >
                  {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </Field>
            <Button type="submit" className="w-full" loading={isSubmitting}>
              Masuk
            </Button>
          </form>

          {!USE_SUPABASE && (
          <div className="mt-8 rounded-xl border border-dashed border-line p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Akun demo</p>
            <p className="mt-1 text-xs text-ink-muted">Klik untuk mengisi otomatis. Password: {DEMO_PASSWORD}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {demoAdmin && (
                <Button variant="secondary" size="sm" onClick={() => fill(demoAdmin.email)}>
                  Kepala Ruangan
                </Button>
              )}
              {demoNurse && (
                <Button variant="secondary" size="sm" onClick={() => fill(demoNurse.email)}>
                  Perawat
                </Button>
              )}
            </div>
          </div>
          )}
          {USE_SUPABASE && (
            <p className="mt-8 text-center text-xs text-ink-muted">Terhubung ke database Supabase.</p>
          )}
        </div>
      </main>
    </div>
  );
}
