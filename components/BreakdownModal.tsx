"use client";
import { useState } from "react";
import { useTeam } from "@/lib/team";
import { callAi } from "@/lib/ai";
import { createTask } from "@/lib/tasksapi";
import { toast } from "@/lib/toast";
import { PRIORITY } from "@/lib/brand";
import type { ProposedTask } from "@/lib/teamai";
import Modal from "./Modal";
import Icon from "./Icon";
import AssigneePicker from "./AssigneePicker";

export default function BreakdownModal({ mode, initial = "", onClose }: { mode: "breakdown" | "extract"; initial?: string; onClose: () => void }) {
  const { team, session, isLeader, reload } = useTeam();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [summary, setSummary] = useState("");
  const [items, setItems] = useState<(ProposedTask & { on: boolean; as: string[] | "all" })[] | null>(null);

  async function go() {
    if (text.trim().length < 10) return setErr("اكتب تفاصيل أكتر.");
    setBusy(true); setErr("");
    try {
      const r = await callAi(mode, mode === "breakdown" ? { goal: text } : { text });
      setSummary(r.summary); setItems(r.tasks.map((t: ProposedTask) => ({ ...t, on: true, as: t.assignees.includes("all") ? "all" : t.assignees })));
    } catch (e: any) { setErr(e?.message || "حدث خطأ"); } finally { setBusy(false); }
  }
  async function publish() {
    if (!items) return;
    setBusy(true); setErr("");
    try {
      let n = 0;
      for (const t of items.filter((x) => x.on)) {
        const due = t.dueInDays > 0 ? new Date(Date.now() + t.dueInDays * 86400000).toISOString().slice(0, 10) : null;
        await createTask({ teamId: team!.id, userId: session!.user.id, title: t.title, description: t.description, priority: t.priority, dueDate: due, assignees: t.as });
        n++;
      }
      toast(`اتنشر ${n} مهمة`); await reload(); onClose();
    } catch (e: any) { setErr(e?.message || "حدث خطأ"); } finally { setBusy(false); }
  }
  const upd = (i: number, p: any) => setItems((a) => a!.map((x, k) => (k === i ? { ...x, ...p } : x)));

  return (
    <Modal title={mode === "breakdown" ? "تقسيم هدف لمهام بالذكاء الاصطناعي" : "استخراج مهام من محضر أو نص"} onClose={onClose} wide>
      {!items ? (
        <div className="space-y-3">
          <p className="text-sm text-muted leading-relaxed">{mode === "breakdown" ? "اكتب الهدف أو الجزء الكبير من المشروع، والذكاء الاصطناعي هيقترح مهام صغيرة موزّعة حسب تخصصات الأعضاء. تراجعها وتعدّلها قبل النشر." : "الصق محضر اجتماع أو ملاحظات، وهيطلّع المهام المطلوبة. تراجعها قبل النشر."}</p>
          <textarea className="field min-h-48" value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "breakdown" ? "مثال: نبني نظام تحكم في سرعة موتور DC بـ PID ونعرض القراءات على شاشة..." : "الصق النص هنا..."} maxLength={20000} />
          {err && <p role="alert" className="text-sm text-err">{err}</p>}
          <button className="btn btn-accent w-full" onClick={go} disabled={busy}><Icon name="sparkle" size={18} />{busy ? "بنحلل..." : "اقترح المهام"}</button>
          {busy && <div className="h-1.5 rounded-full shimmer" />}
          {!isLeader && <p className="text-xs text-warn">النشر للقائد بس، لكن تقدر تشوف الاقتراحات.</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {summary && <p className="text-sm leading-relaxed card p-3">{summary}</p>}
          <ul className="space-y-3">
            {items.map((t, i) => (
              <li key={i} className={`card p-3 space-y-2 ${t.on ? "" : "opacity-50"}`}>
                <div className="flex items-start gap-2"><input type="checkbox" checked={t.on} onChange={(e) => upd(i, { on: e.target.checked })} className="mt-2 w-4 h-4 accent-[var(--accent)]" aria-label="تضمين" />
                  <input className="field font-bold !py-1.5" value={t.title} onChange={(e) => upd(i, { title: e.target.value })} /></div>
                <textarea className="field !py-1.5 text-sm min-h-16" value={t.description} onChange={(e) => upd(i, { description: e.target.value })} />
                <div className="grid grid-cols-2 gap-2">
                  <select className="field !py-1.5 text-sm" value={t.priority} onChange={(e) => upd(i, { priority: e.target.value })}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
                  <label className="flex items-center gap-2 text-sm"><span className="text-muted shrink-0">بعد</span><input type="number" min={0} max={365} className="field !py-1.5 text-center" value={t.dueInDays} onChange={(e) => upd(i, { dueInDays: Math.max(0, Number(e.target.value) || 0) })} /><span className="text-muted shrink-0">يوم</span></label>
                </div>
                <AssigneePicker value={t.as} onChange={(v) => upd(i, { as: v })} />
              </li>
            ))}
          </ul>
          {err && <p role="alert" className="text-sm text-err">{err}</p>}
          <div className="flex gap-2"><button className="btn" onClick={() => setItems(null)}>رجوع</button>
            {isLeader && <button className="btn btn-accent flex-1" onClick={publish} disabled={busy || !items.some((x) => x.on)}>{busy ? "بننشر..." : `انشر ${items.filter((x) => x.on).length} مهمة`}</button>}</div>
        </div>
      )}
    </Modal>
  );
}
