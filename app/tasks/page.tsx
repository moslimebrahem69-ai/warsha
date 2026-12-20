"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useTeam } from "@/lib/team";
import { PRIORITY, STATUS, STATUS_ORDER } from "@/lib/brand";
import { aggStatus, daysUntil, fmtDate } from "@/lib/utils";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import TaskForm from "@/components/TaskForm";
import BreakdownModal from "@/components/BreakdownModal";

export default function Tasks() {
  const { tasks, assignments, members, session, isLeader } = useTeam();
  const uid = session!.user.id;
  const [scope, setScope] = useState<"mine" | "all">("mine"), [member, setMember] = useState(""), [tab, setTab] = useState<string>("todo"), [q, setQ] = useState("");
  const [modal, setModal] = useState<null | "new" | "ai">(null);

  const items = useMemo(() => tasks.map((t) => {
    const as = assignments.filter((a) => a.task_id === t.id);
    const mineA = as.find((a) => a.user_id === uid), memA = member ? as.find((a) => a.user_id === member) : undefined;
    if (scope === "mine" && !mineA) return null;
    if (member && !memA) return null;
    if (q && !(t.title + t.description).toLowerCase().includes(q.toLowerCase())) return null;
    const status = member ? memA!.status : scope === "mine" ? mineA!.status : aggStatus(as.map((a) => a.status));
    return { t, as, status };
  }).filter(Boolean) as { t: (typeof tasks)[number]; as: typeof assignments; status: string }[], [tasks, assignments, scope, member, q, uid]);

  const by = (s: string) => items.filter((x) => x.status === s);
  const Card = ({ x }: { x: (typeof items)[number] }) => {
    const d = x.t.due_date ? daysUntil(x.t.due_date) : null;
    return (
      <Link href={`/tasks/${x.t.id}`} className="card p-3 block hover:bg-panel2 transition-colors">
        <div className="flex items-start gap-2"><p className="font-bold leading-snug flex-1" dir="auto">{x.t.title}</p><span className={`text-[11px] font-extrabold shrink-0 ${PRIORITY[x.t.priority].cls}`}>{PRIORITY[x.t.priority].label}</span></div>
        <div className="flex items-center gap-2 mt-2.5">
          <div className="flex -space-x-2 rtl:space-x-reverse">{x.as.slice(0, 4).map((a) => { const m = members.find((m) => m.user_id === a.user_id); return <span key={a.user_id} className="ring-2 ring-panel rounded-full"><Avatar name={m?.profile.full_name ?? "?"} id={a.user_id} src={m?.profile.avatar_url} size={24} /></span>; })}</div>
          {x.t.assign_all && <span className="chip !text-[10px] !py-0">الكل</span>}
          {x.as.length > 4 && <span className="text-xs text-muted">+{x.as.length - 4}</span>}
          <span className="ms-auto flex items-center gap-1.5">{d !== null && x.status !== "done" && <span className={`text-[11px] font-bold ${d < 0 ? "text-err" : d <= 1 ? "text-warn" : "text-muted"}`}>{d < 0 ? "متأخرة" : fmtDate(x.t.due_date!)}</span>}
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS[x.status].dot }} title={STATUS[x.status].label} /></span>
        </div>
      </Link>
    );
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-extrabold me-auto">المهام</h1>
        {isLeader && <><button className="btn" onClick={() => setModal("ai")}><Icon name="sparkle" size={16} />قسّم بالـAI</button><button className="btn btn-accent" onClick={() => setModal("new")}><Icon name="plus" size={16} />مهمة جديدة</button></>}
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <button className="chip" aria-pressed={scope === "mine" && !member} onClick={() => { setScope("mine"); setMember(""); }}>مهامي</button>
        <button className="chip" aria-pressed={scope === "all" && !member} onClick={() => { setScope("all"); setMember(""); }}>كل الفريق</button>
        <select className="field !w-auto !py-1 text-sm" value={member} onChange={(e) => { setMember(e.target.value); setScope("all"); }} aria-label="عضو"><option value="">حسب العضو...</option>{members.map((m) => <option key={m.user_id} value={m.user_id}>{m.profile.full_name}</option>)}</select>
        <input className="field !w-auto !py-1 text-sm flex-1 min-w-32" placeholder="بحث..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="بحث" />
      </div>

      <div className="md:hidden scroll-x flex gap-1.5">{STATUS_ORDER.map((s) => <button key={s} className="chip shrink-0" aria-pressed={tab === s} onClick={() => setTab(s)}>{STATUS[s].label} <span className="opacity-70">{by(s).length}</span></button>)}</div>

      <div className="md:grid md:grid-cols-5 md:gap-3 md:items-start">
        {STATUS_ORDER.map((s) => (
          <section key={s} className={`${tab === s ? "block" : "hidden"} md:block`}>
            <h2 className="hidden md:flex items-center gap-2 text-sm font-extrabold mb-2 px-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS[s].dot }} />{STATUS[s].label}<span className="text-muted font-normal">{by(s).length}</span></h2>
            <div className="space-y-2">{by(s).map((x) => <Card key={x.t.id} x={x} />)}{by(s).length === 0 && <p className="text-xs text-muted text-center py-6 md:py-3">لا يوجد</p>}</div>
          </section>
        ))}
      </div>

      {modal === "new" && <TaskForm onClose={() => setModal(null)} />}
      {modal === "ai" && <BreakdownModal mode="breakdown" onClose={() => setModal(null)} />}
    </div>
  );
}
