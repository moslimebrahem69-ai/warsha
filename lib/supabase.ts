import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const hasEnv = !!(SB_URL && SB_KEY);
let client: SupabaseClient | null = null;
export const sb = (): SupabaseClient => (client ??= createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "warsha-auth" } }));
