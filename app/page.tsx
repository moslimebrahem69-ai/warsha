"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { STATUS } from "@/lib/brand";
import { daysUntil, fmtDate, fmtTime } from "@/lib/utils";
import { toast } from "@/lib/toast";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import Modal from "@/components/Modal";
import TaskForm from "@/components/TaskForm";

export default function Dashboard() {
  const { team, profile, session, members, tasks, assignments, announcements, meetings, isLeader, online, reload } = useTeam();
  const uid = session!.user.id;
  const [modal, setModal] = useState<null | "task" | "ann" | "meet">(null);

  const mine = useMemo(() => assignments.filter((a) => a.user_id === uid && a.status !== "done").map((a) => ({ a, t: tasks.find((t) => t.id === a.task_id)! })).filter((x) => x.t)
    .sort((x, y) => (x.t.due_date ?? "9999").localeCompare(y.t.due_date ?? "9999")), [assignments, tasks, uid]);
  const overdue = mine.filter((x) => x.t.due_date && daysUntil(x.t.due_date) < 0).length;
  const done = assignments.filter((a) => a.status === "done").length, pct = assignments.length ? Math.round((done / assignments.length) * 100) : 0;
  const upcoming = meetings.filter((m) => new Date(m.starts_at).getTime() > Date.now() - 3600_000).slice(0, 3);
  const hour = new Date().getHours();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-0"><h1 className="text-2xl md:text-3xl font-extrabold">{hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء النور"} {profile?.full_name?.split(" ")[0]}</h1>
          <p className="text-muted mt-1">{team!.name}{team!.tagline ? ` · ${team!.tagline}` : ""}</p></div>
        {isLeader && <div className="flex gap-2 flex-wrap"><button className="btn btn-accent" onClick={() => setModal("task")}><Icon name="plus" size={16} />مهمة</button><button className="btn" onClick={() => setModal("ann")}><Icon name="megaphone" size={16} />إعلان</button><button className="btn" onClick={() => setModal("meet")}><Icon name="calendar" size={16} />اجتماع</button></div>}
      </header>

      {!profile?.specialty && <Link href="/more" className="block card p-4 border-accent bg-soft text-sm font-bold">اكتب تخصصك علشان القائد يوزّع المهام صح ← اضغط هنا</Link>}

      <section className="grid grid-cols-3 gap-3">
        <div className="card p-4"><p className="text-xs text-muted">مهامي المفتوحة</p><p className="text-3xl font-extrabold mt-1">{mine.length}</p></div>
        <div className="card p-4"><p className="text-xs text-muted">متأخرة</p><p className={`text-3xl font-extrabold mt-1 ${overdue ? "text-err" : ""}`}>{overdue}</p></div>
        <div className="card p-4"><p className="text-xs text-muted">تقدّم الفريق</p><p className="text-3xl font-extrabold mt-1 text-accent">{pct}%</p></div>
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <section>
          <div className="flex items-center mb-2"><h2 className="font-extrabold me-auto">مهامي</h2><Link href="/tasks" className="text-sm text-accent font-bold">كل المهام</Link></div>
          {mine.length === 0 ? <p className="card p-5 text-muted text-sm">مفيش مهام مفتوحة عليك. 👌</p> : (
            <ul className="space-y-2">{mine.slice(0, 6).map(({ a, t }) => {
              const d = t.due_date ? daysUntil(t.due_date) : null;
              return <li key={t.id}><Link href={`/tasks/${t.id}`} className="card p-3 flex items-center gap-3 hover:bg-panel2"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: STATUS[a.status].dot }} /><span className="flex-1 truncate font-bold" dir="auto">{t.title}</span>{d !== null && <span className={`text-xs font-bold ${d < 0 ? "text-err" : d <= 1 ? "text-warn" : "text-muted"}`}>{d < 0 ? `متأخرة ${-d}ي` : d === 0 ? "النهارده" : d === 1 ? "بكرة" : fmtDate(t.due_date!)}</span>}</Link></li>;
            })}</ul>
          )}
        </section>

        <section>
          <h2 className="font-extrabold mb-2">الاجتماعات القادمة</h2>
          {upcoming.length === 0 ? <p className="card p-5 text-muted text-sm">مفيش اجتماعات مجدولة.</p> : (
            <ul className="space-y-2">{upcoming.map((m) => (
              <li key={m.id} className="card p-3 flex items-center gap-3"><span className="grid place-items-center w-11 h-11 rounded-xl bg-soft text-accent shrink-0 text-center leading-tight"><span><b className="block text-base">{new Date(m.starts_at).getDate()}</b><span className="text-[10px]">{fmtDate(m.starts_at, { month: "short" })}</span></span></span>
                <div className="min-w-0 flex-1"><p className="font-bold truncate" dir="auto">{m.title}</p><p className="text-xs text-muted">{fmtTime(m.starts_at)}</p></div>
                {m.link && <a href={m.link} target="_blank" rel="noopener noreferrer" className="btn !py-1 !px-2.5 text-xs"><Icon name="link" size={14} />انضم</a>}
                {isLeader && <button aria-label="حذف" className="p-1 text-muted hover:text-err" onClick={async () => { if (confirm("تحذف الاجتماع؟")) { await sb().from("meetings").delete().eq("id", m.id); reload(); } }}><Icon name="trash" size={16} /></button>}</li>
            ))}</ul>
          )}
        </section>
      </div>

      <section>
        <h2 className="font-extrabold mb-2">الإعلانات</h2>
        {announcements.length === 0 ? <p className="card p-5 text-muted text-sm">مفيش إعلانات.</p> : (
          <ul className="space-y-2">{announcements.map((a) => (
            <li key={a.id} className={`card p-4 ${a.pinned ? "border-accent" : ""}`}>
              <div className="flex items-start gap-2"><div className="flex-1 min-w-0"><p className="font-extrabold flex items-center gap-1.5" dir="auto">{a.pinned && <span className="text-accent"><Icon name="pin" size={14} /></span>}{a.title}</p><p className="text-xs text-muted">{fmtDate(a.created_at)}</p></div>
                {isLeader && <div className="flex gap-1"><button aria-label="تثبيت" className={`p-1 ${a.pinned ? "text-accent" : "text-muted"}`} onClick={async () => { await sb().from("announcements").update({ pinned: !a.pinned }).eq("id", a.id); reload(); }}><Icon name="pin" size={16} /></button>
                  <button aria-label="حذف" className="p-1 text-muted hover:text-err" onClick={async () => { if (confirm("تحذف الإعلان؟")) { await sb().from("announcements").delete().eq("id", a.id); reload(); } }}><Icon name="trash" size={16} /></button></div>}</div>
              {a.body && <p className="text-sm mt-2 leading-relaxed whitespace-pre-wrap" dir="auto">{a.body}</p>}
            </li>
          ))}</ul>
        )}
      </section>

      <section>
        <h2 className="font-extrabold mb-2">الفريق</h2>
        <ul className="grid sm:grid-cols-2 gap-2">{members.map((m) => {
          const a = assignments.filter((x) => x.user_id === m.user_id), d = a.filter((x) => x.status === "done").length;
          return <li key={m.user_id} className="card p-3 flex items-center gap-3"><Avatar name={m.profile.full_name} id={m.user_id} online={online.has(m.user_id)} />
            <div className="min-w-0 flex-1"><p className="font-bold text-sm truncate">{m.profile.full_name}{m.role === "leader" && <span className="chip !text-[10px] !py-0 ms-1.5">قائد</span>}</p><p className="text-xs text-muted truncate">{m.profile.specialty || "لم يحدّد تخصصه"}</p>
              <div className="h-1.5 rounded-full bg-panel2 mt-1.5 overflow-hidden"><div className="h-full bg-accent rounded-full" style={{ width: `${a.length ? (d / a.length) * 100 : 0}%` }} /></div></div>
            <span className="text-xs text-muted shrink-0">{d}/{a.length}</span></li>;
        })}</ul>
      </section>

      {modal === "task" && <TaskForm onClose={() => setModal(null)} />}
      {modal === "ann" && <AnnForm onClose={() => setModal(null)} />}
      {modal === "meet" && <MeetForm onClose={() => setModal(null)} />}
    </div>
  );
}

function AnnForm({ onClose }: { onClose: () => void }) {
  const { team, session, reload } = useTeam();
  const [title, setTitle] = useState(""), [body, setBody] = useState(""), [pin, setPin] = useState(false), [busy, setBusy] = useState(false);
  return (
    <Modal title="إعلان جديد" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!title.trim()) return; setBusy(true); const { error } = await sb().from("announcements").insert({ team_id: team!.id, title: title.trim(), body: body.trim(), pinned: pin, created_by: session!.user.id }); setBusy(false); if (error) return toast(error.message); toast("اتنشر الإعلان"); await reload(); onClose(); }}>
        <input className="field font-bold" placeholder="العنوان" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus />
        <textarea className="field min-h-28" placeholder="التفاصيل (اختياري)" value={body} onChange={(e) => setBody(e.target.value)} maxLength={3000} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} className="accent-[var(--accent)]" />تثبيت في أول القايمة</label>
        <button className="btn btn-accent w-full" disabled={busy}>نشر</button>
      </form>
    </Modal>
  );
}

function MeetForm({ onClose }: { onClose: () => void }) {
  const { team, session, reload } = useTeam();
  const [title, setTitle] = useState("اجتماع الفريق"), [when, setWhen] = useState(""), [link, setLink] = useState(""), [busy, setBusy] = useState(false);
  return (
    <Modal title="اجتماع جديد" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!title.trim() || !when) return; setBusy(true); const { error } = await sb().from("meetings").insert({ team_id: team!.id, title: title.trim(), starts_at: new Date(when).toISOString(), link: link.trim(), created_by: session!.user.id }); setBusy(false); if (error) return toast(error.message); toast("اتجدول الاجتماع"); await reload(); onClose(); }}>
        <input className="field font-bold" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
        <input type="datetime-local" className="field" value={when} onChange={(e) => setWhen(e.target.value)} required />
        <input className="field" dir="ltr" placeholder="رابط الاجتماع (Meet/Zoom) اختياري" value={link} onChange={(e) => setLink(e.target.value)} />
        <button className="btn btn-accent w-full" disabled={busy}>جدولة</button>
      </form>
    </Modal>
  );
}
