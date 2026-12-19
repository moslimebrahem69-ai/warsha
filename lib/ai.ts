import { sb } from "./supabase";
import type { AiAction } from "./teamai";

export async function callAi(action: AiAction, payload: any): Promise<any> {
  const { data } = await sb().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("سجّل دخول الأول.");
  const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, payload }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "حدث خطأ، جرّب تاني.");
  return d.result;
}
