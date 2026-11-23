"use client";

import { USE_SUPABASE } from "@/lib/config";
import { DummyDataProvider } from "./DummyProvider";
import { SupabaseDataProvider } from "./SupabaseProvider";

export { useData } from "./data-context";
export type { DataContextValue, LoginResult } from "./data-context";

/** Mode dipilih lewat .env.local (lihat src/lib/config.ts): Supabase jika URL + key terisi dan USE_DUMMY_DATA=false. */
export const DataProvider = USE_SUPABASE ? SupabaseDataProvider : DummyDataProvider;
