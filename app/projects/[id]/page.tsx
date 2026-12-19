"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { BOX_H, BOX_W, egp, layoutBlocks, projectMd, total, type Comp, type PData } from "@/lib/projectutil";
import { download } from "@/lib/utils";
import { toast } from "@/lib/toast";
import type { Project } from "@/lib/types";
import Icon from "@/components/Icon";
import BreakdownModal from "@/components/BreakdownModal";

const TABS = [["overview", "نظرة عامة"], ["parts", "المكونات والتكلفة"], ["roadmap", "خارطة الطريق"], ["risks", "المخاطر"], ["diagram", "المخطط"], ["eval", "التقييم"], ["code", "الكود"], ["export", "تصدير"]] as const;
type Tab = (typeof TABS)[number][0];
const GROUP: Record<string, string> = { input: "var(--info)", process: "var(--accent)", output: "var(--ok)", power: "var(--warn)", comm: "#8A5BB5" };
const GROUP_L: Record<string, string> = { input: "مدخلات", process: "معالجة", output: "مخرجات", power: "طاقة", comm: "اتصال" };

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { team, session, isLeader } = useTeam();
  const uid = session!.user.id;
  const [p, setP] = useState<Project | null | undefined>(undefined), [tab, setTab] = useState<Tab>("overview");
  const [comps, setComps] = useState<Comp[]>([]), [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [ai, setAi] = useState(false);

  useEffect(() => { sb().from("projects").select("*").eq("id", id).maybeSingle().then(({ data }) => { setP((data as Project) ?? null); setComps(((data as Project)?.data as PData)?.components ?? []); }); }, [id]);
  const d = p?.data as PData | undefined;
  const can = !!p && (p.created_by === uid || isLeader);
  const sum = useMemo(() => total(comps), [comps]);
  const lay = useMemo(() => (d ? layoutBlocks(d.blocks.nodes) : null), [d]);

  if (p === undefined) return <div className="h-40 rounded-2xl shimmer" />;
  if (!p || !d) return <div className="card p-8 text-center mt-6"><p className="font-extrabold text-lg">المشروع مش موجود</p><Link href="/projects" className="btn btn-accent mt-4">رجوع</Link></div>;
  const budget = Number(p.params?.budget) || 0, full: PData = { ...d, components: comps };

  const upd = (i: number, patch: Partial<Comp>) => { setComps((c) => c.map((x, k) => (k === i ? { ...x, ...patch } : x))); setDirty(true); };
  async function save() {
    setBusy(true);
    const { error } = await sb().from("projects").update({ data: { ...d, components: comps } }).eq("id", id);
    setBusy(false);
    if (error) return toast(error.message);
    setDirty(false); toast("اتحفظت التعديلات");
  }
  async function pptx() {
    setBusy(true);
    try { const g = await (await import("@/lib/pptx")).buildPptx(p!.title, p!.field, full, { team: team!.name, budget }); await g.writeFile({ fileName: `${p!.title.slice(0, 40)}.pptx` }); }
    catch (e: any) { toast(e?.message || "تعذّر إنشاء الشرائح"); } finally { setBusy(false); }
  }
  const roadmapGoal = `مشروع: ${p.title}\n${p.description}\n\nخارطة الطريق:\n${d.roadmap.map((r, i) => `${i + 1}. ${r.phase} (${r.weeks} أسبوع): ${r.tasks.join("، ")}. المخرج: ${r.deliverable}`).join("\n")}`;
  const totalWeeks = d.roadmap.reduce((n, r) => n + r.weeks, 0) || 1;
  const Score = ({ l, v }: { l: string; v: number }) => <div><div className="flex justify-between text-sm mb-1"><span className="font-bold">{l}</span><span className="text-muted">{v}/100</span></div><div className="h-2.5 rounded-full bg-panel2 overflow-hidden"><div className="h-full bg-accent rounded-full" style={{ width: `${v}%` }} /></div></div>;

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-2"><Link href="/projects" className="p-1.5 -ms-1.5 text-muted" aria-label="رجوع"><span className="inline-block rotate-180"><Icon name="back" /></span></Link>
        <div className="min-w-0 flex-1"><h1 className="text-xl md:text-2xl font-extrabold leading-snug" dir="auto">{p.title}</h1><p className="text-sm text-muted">{p.field} · {p.params?.difficulty} · {p.params?.weeks} أسبوع</p></div>
        {can && <button className="btn btn-ghost btn-danger !px-2" aria-label="حذف" onClick={async () => { if (confirm("تحذف الخطة دي؟")) { await sb().from("projects").delete().eq("id", id); router.push("/projects"); } }}><Icon name="trash" size={18} /></button>}</header>

      <div className="sticky top-0 z-20 -mx-4 px-4 md:mx-0 md:px-0 py-2 bg-bg/95 backdrop-blur print:hidden" role="tablist"><div className="scroll-x flex gap-1.5">{TABS.map(([t, l]) => <button key={t} role="tab" aria-selected={tab === t} className="chip shrink-0" onClick={() => setTab(t)}>{l}</button>)}</div></div>

      <div className="print:hidden space-y-4">
        {tab === "overview" && (<>
          <div className="card p-5"><p className="leading-loose" dir="auto">{d.summary}</p></div>
          <div className="card p-5 bg-soft border-transparent"><p className="font-extrabold">الجدوى: <span className="text-accent">{d.feasibility.score}/100</span> — {d.feasibility.level}</p><p className="text-sm mt-1 leading-relaxed" dir="auto">{d.feasibility.notes}</p><p className="text-[11px] text-muted mt-2">تقدير من الذكاء الاصطناعي وليس قياساً. يراجعه المشرف.</p></div>
          <div className="card p-5"><h2 className="font-extrabold mb-2">الأهداف</h2><ul className="list-disc ms-5 space-y-1.5 leading-relaxed">{d.objectives.map((o, i) => <li key={i} dir="auto">{o}</li>)}</ul></div>
          {d.docChapters.length > 0 && <div className="card p-5"><h2 className="font-extrabold mb-2">فصول تقرير المشروع المقترحة</h2><ol className="list-decimal ms-5 space-y-1">{d.docChapters.map((c, i) => <li key={i} dir="auto">{c}</li>)}</ol></div>}
        </>)}

        {tab === "parts" && (<>
          <div className="grid grid-cols-3 gap-3 text-center"><div className="card p-3"><p className="text-xs text-muted">إجمالي التكلفة</p><p className="text-xl font-extrabold">{egp(sum)}</p></div><div className="card p-3"><p className="text-xs text-muted">الميزانية</p><p className="text-xl font-extrabold">{budget ? egp(budget) : "—"}</p></div><div className="card p-3"><p className="text-xs text-muted">الفرق</p><p className={`text-xl font-extrabold ${budget && sum > budget ? "text-err" : "text-ok"}`}>{budget ? `${sum > budget ? "+" : "-"}${egp(Math.abs(budget - sum))}` : "—"}</p></div></div>
          <p className="text-xs text-warn leading-relaxed">الأسعار تقديرية من الذكاء الاصطناعي بالجنيه. راجعها من السوق وعدّلها هنا، والمجاميع بتتحسب تلقائي.</p>
          <ul className="space-y-2">{comps.map((c, i) => (
            <li key={i} className="card p-3 space-y-2">
              <div className="flex gap-2 items-center"><input className="field font-bold !py-1.5" value={c.name} onChange={(e) => upd(i, { name: e.target.value })} disabled={!can} />{can && <button aria-label="حذف" className="p-1 text-muted hover:text-err" onClick={() => { setComps((x) => x.filter((_, k) => k !== i)); setDirty(true); }}><Icon name="trash" size={16} /></button>}</div>
              <input className="field !py-1.5 text-sm" placeholder="الغرض" value={c.purpose} onChange={(e) => upd(i, { purpose: e.target.value })} disabled={!can} />
              <div className="grid grid-cols-3 gap-2 items-center"><label className="text-xs text-muted">الكمية<input className="field !py-1.5 text-center mt-0.5" inputMode="numeric" value={c.qty} onChange={(e) => upd(i, { qty: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1) })} disabled={!can} /></label>
                <label className="text-xs text-muted">سعر الوحدة (ج)<input className="field !py-1.5 text-center mt-0.5" inputMode="decimal" value={c.unitPrice} onChange={(e) => upd(i, { unitPrice: Math.max(0, Number(e.target.value.replace(/[^\d.]/g, "")) || 0) })} disabled={!can} /></label>
                <p className="text-center"><span className="text-xs text-muted block">الإجمالي</span><b>{egp(c.qty * c.unitPrice)}</b></p></div>
            </li>))}</ul>
          {can && <div className="flex gap-2"><button className="btn" onClick={() => { setComps((x) => [...x, { name: "مكوّن جديد", qty: 1, unitPrice: 0, purpose: "" }]); setDirty(true); }}><Icon name="plus" size={16} />إضافة مكوّن</button><button className="btn btn-accent" disabled={!dirty || busy} onClick={save}>حفظ التعديلات</button></div>}
        </>)}

        {tab === "roadmap" && (<>
          <div className="card p-4 space-y-2"><p className="text-xs font-bold text-muted">الجدول الزمني ({totalWeeks} أسبوع)</p>
            <div className="flex h-9 rounded-xl overflow-hidden" dir="rtl">{d.roadmap.map((r, i) => <div key={i} className="grid place-items-center text-[11px] font-bold text-white overflow-hidden px-1" style={{ width: `${(r.weeks / totalWeeks) * 100}%`, background: `color-mix(in srgb, var(--accent) ${100 - i * (60 / Math.max(1, d.roadmap.length))}%, var(--panel2))` }} title={r.phase}>{r.weeks}</div>)}</div></div>
          <ol className="space-y-3">{d.roadmap.map((r, i) => <li key={i} className="card p-4"><p className="font-extrabold" dir="auto">{i + 1}. {r.phase} <span className="text-muted font-normal text-sm">({r.weeks} أسبوع)</span></p><ul className="list-disc ms-5 mt-2 space-y-1 text-sm leading-relaxed">{r.tasks.map((t, k) => <li key={k} dir="auto">{t}</li>)}</ul>{r.deliverable && <p className="text-sm mt-2 rounded-xl bg-soft p-2.5" dir="auto"><b>المخرج: </b>{r.deliverable}</p>}</li>)}</ol>
          {isLeader && <button className="btn btn-accent" onClick={() => setAi(true)}><Icon name="sparkle" size={16} />حوّل الخارطة لمهام للفريق</button>}
        </>)}

        {tab === "risks" && <ul className="space-y-2">{d.risks.map((r, i) => <li key={i} className="card p-4 space-y-1"><p className="font-extrabold" dir="auto">{r.risk}</p><p className="text-sm text-muted" dir="auto"><b>الأثر: </b>{r.impact}</p><p className="text-sm" dir="auto"><b className="text-ok">الحل: </b>{r.mitigation}</p></li>)}{d.risks.length === 0 && <p className="card p-5 text-muted">لا توجد مخاطر مسجّلة.</p>}</ul>}

        {tab === "diagram" && lay && (
          <div className="card p-3 overflow-x-auto thin">
            <svg viewBox={`0 0 ${lay.width} ${lay.height}`} className="w-full min-w-[640px]" style={{ direction: "ltr" }} role="img" aria-label="مخطط كتل النظام">
              <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--muted)" /></marker></defs>
              {d.blocks.edges.map((e, i) => { const a = lay.boxes.find((b) => b.id === e.from), b = lay.boxes.find((b) => b.id === e.to); if (!a || !b) return null;
                const x1 = a.x + (b.x > a.x ? BOX_W : b.x < a.x ? 0 : BOX_W / 2), y1 = a.y + (b.x === a.x ? (b.y > a.y ? BOX_H : 0) : BOX_H / 2), x2 = b.x + (b.x > a.x ? 0 : b.x < a.x ? BOX_W : BOX_W / 2), y2 = b.y + (b.x === a.x ? (b.y > a.y ? 0 : BOX_H) : BOX_H / 2);
                return <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--muted)" strokeWidth="1.6" markerEnd="url(#arr)" />{e.label && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} fontSize="10" fill="var(--muted)" textAnchor="middle">{e.label}</text>}</g>; })}
              {lay.boxes.map((b) => <g key={b.id}><rect x={b.x} y={b.y} width={BOX_W} height={BOX_H} rx="10" fill={GROUP[b.group]} /><text x={b.x + BOX_W / 2} y={b.y + BOX_H / 2 + 4} fontSize="12" fontWeight="700" fill="#fff" textAnchor="middle">{b.label.length > 24 ? b.label.slice(0, 23) + "…" : b.label}</text></g>)}
            </svg>
            <div className="flex flex-wrap gap-2 mt-2 text-xs">{Object.entries(GROUP_L).map(([k, l]) => <span key={k} className="flex items-center gap-1"><span className="w-3 h-3 rounded" style={{ background: GROUP[k] }} />{l}</span>)}</div>
          </div>
        )}

        {tab === "eval" && (<div className="card p-5 space-y-4"><Score l="الجانب التقني" v={d.evaluation.technical} /><Score l="الابتكار" v={d.evaluation.innovation} /><Score l="التكلفة" v={d.evaluation.cost} /><p className="text-sm leading-relaxed" dir="auto">{d.evaluation.notes}</p><p className="text-xs text-warn">هذه تقديرات من الذكاء الاصطناعي، مش قياسات فعلية.</p></div>)}

        {tab === "code" && (d.code.code ? <div className="space-y-2"><p className="text-sm text-muted" dir="auto">{d.code.notes}</p><pre className="mono text-xs card p-4 overflow-auto thin max-h-[60vh] leading-relaxed">{d.code.code}</pre><button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(d.code.code); toast("اتنسخ الكود"); } catch { toast("تعذّر النسخ"); } }}><Icon name="copy" size={16} />نسخ</button></div> : <p className="card p-5 text-muted">مفيش كود مبدئي.</p>)}

        {tab === "export" && (
          <div className="card p-5 space-y-3">
            <p className="text-sm text-muted leading-relaxed">اعمل ملف تبعته للدكتور: شرائح PowerPoint جاهزة للعرض، أو ملف PDF، أو Markdown.</p>
            <div className="flex flex-wrap gap-2"><button className="btn btn-accent" onClick={pptx} disabled={busy}><Icon name="download" size={16} />{busy ? "بنجهّز..." : "شرائح PowerPoint"}</button>
              <button className="btn" onClick={() => window.print()}><Icon name="download" size={16} />PDF</button>
              <button className="btn" onClick={() => download(`${p.title.slice(0, 40)}.md`, projectMd(p.title, p.field, full, budget), "text/markdown")}><Icon name="download" size={16} />Markdown</button></div>
            <p className="text-xs text-muted">الشرائح بتتولّد على جهازك. راجع الأسعار والتقييمات قبل ما تقدّمها، وراجع شكل الشرائح (اتجاه الكتابة والخطوط) على جهازك.</p>
          </div>
        )}
      </div>

      <div className="print-only" dir="rtl">
        <h1 style={{ fontSize: "1.6rem", fontWeight: 800 }}>{p.title}</h1><p>{p.field}</p><p>{d.summary}</p>
        <h2 style={{ fontWeight: 800, marginTop: 10 }}>الجدوى: {d.feasibility.score}/100 ({d.feasibility.level})</h2><p>{d.feasibility.notes}</p>
        <h2 style={{ fontWeight: 800, marginTop: 10 }}>الأهداف</h2><ul>{d.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
        <h2 style={{ fontWeight: 800, marginTop: 10 }}>المكونات (أسعار تقريبية)</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}><tbody>{comps.map((c, i) => <tr key={i}><td style={{ border: "1px solid #999", padding: 4 }}>{c.name}</td><td style={{ border: "1px solid #999", padding: 4 }}>{c.qty}</td><td style={{ border: "1px solid #999", padding: 4 }}>{c.unitPrice}</td><td style={{ border: "1px solid #999", padding: 4 }}>{c.qty * c.unitPrice}</td></tr>)}<tr><td colSpan={3} style={{ border: "1px solid #999", padding: 4 }}><b>الإجمالي</b></td><td style={{ border: "1px solid #999", padding: 4 }}><b>{sum}</b></td></tr></tbody></table>
        <h2 style={{ fontWeight: 800, marginTop: 10 }}>خارطة الطريق</h2><ol>{d.roadmap.map((r, i) => <li key={i}><b>{r.phase}</b> ({r.weeks} أسبوع): {r.tasks.join("، ")} — المخرج: {r.deliverable}</li>)}</ol>
        <h2 style={{ fontWeight: 800, marginTop: 10 }}>المخاطر</h2><ul>{d.risks.map((r, i) => <li key={i}><b>{r.risk}</b>: {r.mitigation}</li>)}</ul>
        <p style={{ fontSize: "0.8rem", marginTop: 12 }}>خطة مولّدة بالذكاء الاصطناعي عبر ورشة. الأسعار والتقييمات تقديرية.</p>
      </div>
      {ai && <BreakdownModal mode="breakdown" initial={roadmapGoal} onClose={() => setAi(false)} />}
    </div>
  );
}
