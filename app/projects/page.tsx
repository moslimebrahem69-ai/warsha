"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { callAi } from "@/lib/ai";
import { fmtDate } from "@/lib/utils";
import { toast } from "@/lib/toast";
import type { Project } from "@/lib/types";
import Icon from "@/components/Icon";
import Modal from "@/components/Modal";

const FIELDS = ["ميكاترونيكس", "تحكم آلي", "روبوتات", "إنترنت الأشياء IoT", "طاقة متجددة", "أنظمة طبية", "زراعة ذكية", "تصنيع وCNC", "أخرى"];

export default function Projects() {
  const { team, session, members, byId } = useTeam();
  const uid = session!.user.id, tid = team!.id, router = useRouter();
  const [list, setList] = useState<Project[]>([]), [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", description: "", field: FIELDS[0], difficulty: "متوسط", budget: "15000", weeks: "16" });
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");

  const load = useCallback(async () => { const { data } = await sb().from("projects").select("*").eq("team_id", tid).order("created_at", { ascending: false }); setList((data ?? []) as Project[]); }, [tid]);
  useEffect(() => { load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (f.title.trim().length < 4) return setErr("اكتب عنوان المشروع.");
    setBusy(true); setErr("");
    try {
      const params = { difficulty: f.difficulty, budget: Number(f.budget) || 0, weeks: Number(f.weeks) || 16, teamSize: members.length };
      const data = await callAi("project_plan", { title: f.title, description: f.description, field: f.field, ...params });
      const { data: row, error } = await sb().from("projects").insert({ team_id: tid, title: f.title.trim(), description: f.description.trim(), field: f.field, params, data, created_by: uid }).select("id").single();
      if (error) throw new Error(error.message);
      toast("اتعملت الخطة"); router.push(`/projects/${row!.id}`);
    } catch (e: any) { setErr(e?.message || "حدث خطأ"); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2"><div className="me-auto"><h1 className="text-2xl font-extrabold">المشاريع</h1><p className="text-sm text-muted">خطط مشاريع هندسية كاملة بالذكاء الاصطناعي: جدوى، مكونات وتكلفة، خارطة طريق، مخاطر، ومخطط.</p></div>
        <button className="btn btn-accent" onClick={() => setOpen(true)}><Icon name="sparkle" size={16} />خطة جديدة</button></header>
      {list.length === 0 ? <p className="card p-8 text-center text-muted">لسه مفيش خطط. اعمل أول خطة لمشروع التخرج.</p> : (
        <ul className="grid sm:grid-cols-2 gap-3">{list.map((p) => (
          <li key={p.id}><Link href={`/projects/${p.id}`} className="card p-4 block hover:bg-panel2 space-y-2"><p className="font-extrabold leading-snug" dir="auto">{p.title}</p><p className="text-xs text-muted line-clamp-2" dir="auto">{p.data?.summary}</p>
            <div className="flex flex-wrap items-center gap-1.5 text-xs"><span className="chip">{p.field}</span>{p.data?.feasibility && <span className="chip">جدوى {p.data.feasibility.score}/100</span>}<span className="text-muted ms-auto">{byId(p.created_by ?? "")?.profile.full_name?.split(" ")[0]} · {fmtDate(p.created_at)}</span></div></Link></li>
        ))}</ul>
      )}
      {open && (
        <Modal title="خطة مشروع جديدة" onClose={() => !busy && setOpen(false)} wide>
          <form onSubmit={create} className="space-y-3">
            <input className="field font-bold" placeholder="عنوان المشروع" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={200} autoFocus />
            <textarea className="field min-h-28" placeholder="وصف الفكرة: المشكلة، والحل المقترح، وأي مكونات أو قيود تعرفها..." value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={3000} />
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="text-xs font-bold text-muted">المجال</span><select className="field mt-1" value={f.field} onChange={(e) => setF({ ...f, field: e.target.value })}>{FIELDS.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label className="block"><span className="text-xs font-bold text-muted">الصعوبة</span><select className="field mt-1" value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })}>{["سهل", "متوسط", "صعب"].map((x) => <option key={x}>{x}</option>)}</select></label>
              <label className="block"><span className="text-xs font-bold text-muted">الميزانية (جنيه)</span><input className="field mt-1" inputMode="numeric" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value.replace(/\D/g, "") })} /></label>
              <label className="block"><span className="text-xs font-bold text-muted">المدة (أسابيع)</span><input className="field mt-1" inputMode="numeric" value={f.weeks} onChange={(e) => setF({ ...f, weeks: e.target.value.replace(/\D/g, "") })} /></label>
            </div>
            {err && <p role="alert" className="text-sm text-err">{err}</p>}
            <button className="btn btn-accent w-full" disabled={busy}><Icon name="sparkle" size={18} />{busy ? "بنجهّز الخطة (ممكن تاخد دقيقة)..." : "ولّد الخطة"}</button>
            {busy && <div className="h-1.5 rounded-full shimmer" />}
          </form>
        </Modal>
      )}
    </div>
  );
}
