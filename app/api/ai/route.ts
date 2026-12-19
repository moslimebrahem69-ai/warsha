import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { buildAiBody, sanitizeAi, type AiAction } from "@/lib/teamai";
import { generate } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

const hits = new Map<string, { n: number; t: number }>();
const LIMIT = 40, WINDOW = 10 * 60 * 1000;
function limited(k: string) {
  const now = Date.now(), h = hits.get(k);
  if (!h || now - h.t > WINDOW) { hits.set(k, { n: 1, t: now }); return false; }
  return ++h.n > LIMIT;
}
const err = (m: string, s: number) => NextResponse.json({ error: m }, { status: s });
const ACTIONS: AiAction[] = ["assistant", "breakdown", "extract", "summarize_chat", "project_plan", "transcribe"];
const parse = (t: string) => { try { return JSON.parse(t); } catch { const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1)); throw new Error("رد الذكاء الاصطناعي غير مفهوم."); } };

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, key = process.env.GEMINI_API_KEY;
  if (!url || !anon) return err("Supabase غير مضبوط على السيرفر.", 500);
  if (!key) return err("مفتاح الذكاء الاصطناعي (GEMINI_API_KEY) غير مضبوط على السيرفر.", 500);
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return err("سجّل دخول الأول.", 401);

  const sb = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u } = await sb.auth.getUser(token);
  if (!u?.user) return err("الجلسة منتهية، سجّل دخول تاني.", 401);
  const { data: tm } = await sb.from("team_members").select("team_id").eq("user_id", u.user.id).maybeSingle();
  if (!tm) return err("الميزة دي للأعضاء في الفريق بس.", 403);
  if (limited(u.user.id)) return err("عدد الطلبات كبير، جرّب بعد دقائق.", 429);

  let b: any;
  try { b = await req.json(); } catch { return err("طلب غير صالح.", 400); }
  if (!ACTIONS.includes(b?.action) || typeof b?.payload !== "object" || !b.payload) return err("طلب غير صالح.", 400);
  const p = b.payload;
  if (Array.isArray(p.images) && (p.images.length > 6 || p.images.some((i: any) => typeof i?.data !== "string" || i.data.length > 2_000_000))) return err("الصور كبيرة أو كتير.", 400);
  if (p.image?.data && String(p.image.data).length > 2_500_000) return err("الصورة كبيرة.", 400);

  try {
    const [{ data: team }, { data: mem }, { data: tasks }, { data: asg }] = await Promise.all([
      sb.from("teams").select("name").eq("id", tm.team_id).single(),
      sb.from("team_members").select("user_id").eq("team_id", tm.team_id),
      sb.from("tasks").select("id,title").eq("team_id", tm.team_id).order("created_at", { ascending: false }).limit(60),
      sb.from("task_assignments").select("task_id,user_id,status").eq("team_id", tm.team_id),
    ]);
    const ids = (mem ?? []).map((m: any) => m.user_id);
    const { data: profs } = await sb.from("profiles").select("id,full_name,specialty").in("id", ids);
    const name = new Map((profs ?? []).map((x: any) => [x.id, x.full_name]));
    const ctx = {
      teamName: team?.name ?? "الفريق",
      members: (profs ?? []).map((x: any) => ({ id: x.id, name: x.full_name, specialty: x.specialty })),
      openTasks: (tasks ?? []).map((t: any) => {
        const a = (asg ?? []).filter((x: any) => x.task_id === t.id);
        return { title: t.title, status: a.length && a.every((x: any) => x.status === "done") ? "مكتملة" : "مفتوحة", assignees: a.map((x: any) => name.get(x.user_id) ?? "").filter(Boolean).join("، ") };
      }).filter((t: any) => t.status === "مفتوحة"),
    };
    const { body, kind } = buildAiBody(b.action, p, ctx);
    const out = await generate(body, key, process.env.GEMINI_MODEL);
    if (!out.ok) return err(out.message, 502);
    return NextResponse.json({ result: sanitizeAi(kind, parse(out.text), ids) });
  } catch (e: any) { return err(e?.message || "تعذّر تنفيذ الطلب.", 502); }
}
