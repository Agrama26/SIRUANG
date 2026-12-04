import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";
import type { Shift } from "@/types";
import { USE_SUPABASE } from "./config";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(prefix = "id") {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

/** Jeda buatan agar tombol loading terlihat di mode dummy; tidak diperlukan di mode Supabase. */
export const sleep = (ms: number) => (USE_SUPABASE ? Promise.resolve() : new Promise<void>((resolve) => setTimeout(resolve, ms)));

/* ---------- Tanggal & waktu ---------- */

export const toDateStr = (d: Date) => format(d, "yyyy-MM-dd");
export const todayStr = () => toDateStr(new Date());
export const addDaysStr = (date: string, n: number) => toDateStr(addDays(parseISO(date), n));
export const isoToDateStr = (iso: string) => toDateStr(parseISO(iso));

/** Gabungkan tanggal (yyyy-MM-dd) dengan jam dari `timeFrom`, hasilnya ISO string. */
export function combineDate(date: string, timeFrom: Date = new Date()) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, timeFrom.getHours(), timeFrom.getMinutes(), 0, 0).toISOString();
}

export const formatTanggal = (v: string) => format(parseISO(v), "d MMM yyyy", { locale: localeId });
/** "2026-11" → "November 2026" */
export const formatBulan = (ym: string) => format(parseISO(`${ym}-01`), "MMMM yyyy", { locale: localeId });
export const formatTanggalSingkat = (v: string) => format(parseISO(v), "d MMM", { locale: localeId });
export const formatTanggalPanjang = (v: string) =>
  format(parseISO(v), "EEEE, d MMMM yyyy", { locale: localeId });
export const formatWaktu = (iso: string) => format(parseISO(iso), "HH.mm");
export const formatTanggalWaktu = (iso: string) =>
  format(parseISO(iso), "d MMM yyyy, HH.mm", { locale: localeId });

export function formatWaktuRelatif(iso: string) {
  const d = isoToDateStr(iso);
  const today = todayStr();
  if (d === today) return `Hari ini, ${formatWaktu(iso)}`;
  if (d === addDaysStr(today, -1)) return `Kemarin, ${formatWaktu(iso)}`;
  return formatTanggalWaktu(iso);
}

/** Shift yang sedang berjalan beserta tanggal mulainya (shift malam setelah tengah malam = kemarin). */
export function getShiftContext(now: Date = new Date()): { shift: Shift; date: string } {
  const h = now.getHours();
  if (h >= 7 && h < 14) return { shift: "pagi", date: toDateStr(now) };
  if (h >= 14 && h < 21) return { shift: "siang", date: toDateStr(now) };
  return { shift: "malam", date: h < 7 ? toDateStr(addDays(now, -1)) : toDateStr(now) };
}

export function salam(now: Date = new Date()) {
  const h = now.getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export function lamaRawat(masuk: string, keluar?: string) {
  return Math.max(1, differenceInCalendarDays(keluar ? parseISO(keluar) : new Date(), parseISO(masuk)));
}

/** Gelar yang dibuang saat membuat inisial (daftar eksplisit agar nama seperti "Salsabila" tidak ikut terbuang). */
const GELAR = new Set([
  "ns", "ners", "hj", "h", "dr", "drs", "dra", "prof", "tgk", "tgku",
  "skep", "skm", "skeb", "sked", "spkj", "spkjkep", "mkep", "mkes", "mkm", "amd", "akep", "kep",
]);
export function initials(nama: string) {
  const words = nama
    .split(/[\s,]+/)
    .map((w) => w.replace(/[.]/g, ""))
    .filter((w) => w && !GELAR.has(w.toLowerCase()));
  const picked = (words.length ? words : [nama]).slice(0, 2);
  return picked.map((w) => w[0]?.toUpperCase() ?? "").join("");
}
