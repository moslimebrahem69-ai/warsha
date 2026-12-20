"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { uploadFile, removeFile } from "@/lib/files";
import { PRIORITY, STATUS } from "@/lib/brand";
import { daysUntil, fmtDate, fmtTime } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { sendPushNotification } from "@/lib/push";
import type { Comment, TaskFile } from "@/lib/types";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import { FileLink, ImageThumb, isImage } from "@/components/FileLink";

export default function TaskPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { tasks, assignments, members, session, team, isLeader, reload, byId } = useTeam();
  const uid = session!.user.id;
  const task = tasks.find((t) => t.id === id);
  const as = assignments.filter((a) => a.task_id === id);
  const mine = as.find((a) => a.user_id === uid);
  const [files, setFiles] = useState<TaskFile[]>([]), [comments, setComments] = useState<Comment[]>([]);
  const [note, setNote] = useState(""), [busy, setBusy] = useState(""), [cmt, setCmt] = useState("");
  const [edit, setEdit] = useState(false), [form, setForm] = useState({ title: "", description: "", priority: "normal", due: "" });
  const [fb, setFb] = useState<Record<string, string>>({});
  const pick = useRef<HTMLInputElement>(null);

  const loadExtra = useCallback(async () => {
    const c = sb();
    const [f, cm] = await Promise.all([c.from("task_files").select("*").eq("task_id", id).order("created_at"), c.from("task_comments").select("*").eq("task_id", id).order("created_at")]);
    setFiles((f.data ?? []) as TaskFile[]); setComments((cm.data ?? []) as Comment[]);
  }, [id]);
  useEffect(() => {
    loadExtra();
    const ch = sb().channel(`task-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "task_files", filter: `task_id=eq.${id}` }, loadExtra)
      .on("postgres_changes", { event: "*", schema: "public", table: "task_comments", filter: `task_id=eq.${id}` }, loadExtra).subscribe();
    return () => { sb().removeChannel(ch); };
  }, [id, loadExtra]);
  useEffect(() => { if (mine) setNote(mine.note); }, [mine?.note]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!task) return <div className="card p-8 text-center mt-6"><p className="font-extrabold text-lg">المهمة مش موجودة</p><Link href="/tasks" className="btn btn-accent mt-4">رجوع للمهام</Link></div>;

  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); await reload(); } catch (e: any) { toast(e?.message || "حدث خطأ"); } finally { setBusy(""); } };
  const setStatus = (user: string, status: string, extra: Record<string, any> = {}) => run("st" + user + status, async () => {
    const { error } = await sb().from("task_assignments").update({ status, ...extra }).eq("task_id", id).eq("user_id", user);
    if (error) throw new Error(error.message);
    const meName = byId(uid)?.profile.full_name?.split(" ")[0] || "عضو";
    const leaderIds = members.filter((m) => m.role === "leader").map((m) => m.user_id);
    if (status === "review") {
      sendPushNotification({ teamId: team!.id, title: `تسليم جديد: ${task.title}`, body: `${meName} سلّم شغله للمراجعة`, url: `/tasks/${id}`, tag: `task-${id}`, toUserIds: leaderIds });
    } else if (status === "done") {
      sendPushNotification({ teamId: team!.id, title: `اتقبلت مهمتك: ${task.title}`, body: extra.feedback ? `ملاحظة القائد: ${extra.feedback}` : "تسلم إيدك!", url: `/tasks/${id}`, tag: `task-${id}`, toUserIds: [user] });
    } else if (status === "changes") {
      sendPushNotification({ teamId: team!.id, title: `طلب تعديل: ${task.title}`, body: extra.feedback ? `${extra.feedback}` : "راجع ملاحظة القائد على المهمة", url: `/tasks/${id}`, tag: `task-${id}`, toUserIds: [user] });
    } else if (status === "in_progress") {
      sendPushNotification({ teamId: team!.id, title: `بدء شغل: ${task.title}`, body: `${meName} بدأ التنفيذ`, url: `/tasks/${id}`, tag: `task-${id}`, toUserIds: leaderIds });
    }
  });
  const upload = (list: FileList | null) => run("up", async () => {
    for (const f of Array.from(list ?? []).slice(0, 10)) {
      const up = await uploadFile(team!.id, "tasks", f);
      const { error } = await sb().from("task_files").insert({ task_id: id, team_id: team!.id, uploader: uid, kind: "delivery", name: up.name, path: up.path, size: up.size, mime: up.mime });
      if (error) throw new Error(error.message);
    }
    await loadExtra(); toast("اترفع التسليم"); const meName = byId(uid)?.profile.full_name?.split(" ")[0] || "عضو"; const leaderIds = members.filter((m) => m.role === "leader").map((m) => m.user_id); sendPushNotification({ teamId: team!.id, title: `ملف تسليم جديد: ${task.title}`, body: `${meName} رفع ملف تسليم`, url: `/tasks/${id}`, tag: `task-${id}`, toUserIds: leaderIds });
  });
  const d = task.due_date ? daysUntil(task.due_date) : null;
  const brief = files.filter((f) => f.kind === "brief"), deliveries = (u: string) => files.filter((f) => f.kind === "delivery" && f.uploader === u);
  const unassigned = members.filter((m) => !as.some((a) => a.user_id === m.user_id));

  return (
    <div className="space-y-5 max-w-3xl">
      <Link href="/tasks" className="text-sm text-muted font-bold inline-flex items-center gap-1"><span className="rotate-180 inline-block"><Icon name="back" size={16} /></span>المهام</Link>

      <header className="card p-5">
        {!edit ? (
          <>
            <div className="flex items-start gap-3"><h1 className="text-xl md:text-2xl font-extrabold flex-1 leading-snug" dir="auto">{task.title}</h1>
              {isLeader && <div className="flex gap-1"><button aria-label="تعديل" className="p-1.5 text-muted" onClick={() => { setForm({ title: task.title, description: task.description, priority: task.priority, due: task.due_date ?? "" }); setEdit(true); }}><Icon name="edit" size={18} /></button>
                <button aria-label="حذف" className="p-1.5 text-muted hover:text-err" onClick={() => run("del", async () => { if (!confirm("تحذف المهمة وكل تسليماتها؟")) return; for (const f of files) await removeFile(f.path); const { error } = await sb().from("tasks").delete().eq("id", id); if (error) throw new Error(error.message); router.push("/tasks"); })}><Icon name="trash" size={18} /></button></div>}</div>
            <div className="flex flex-wrap gap-2 mt-3 text-xs font-bold"><span className={`chip ${PRIORITY[task.priority].cls}`}>{PRIORITY[task.priority].label}</span>
              {task.due_date && <span className={`chip ${d! < 0 ? "text-err" : d! <= 1 ? "text-warn" : ""}`}><Icon name="calendar" size={13} />{fmtDate(task.due_date, { day: "numeric", month: "long" })}{d! < 0 ? " (متأخرة)" : ""}</span>}
              {task.assign_all && <span className="chip">على الكل</span>}</div>
            {task.description && <p className="mt-4 leading-loose whitespace-pre-wrap" dir="auto">{task.description}</p>}
            {brief.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{brief.map((f) => <FileLink key={f.id} path={f.path} name={f.name} size={f.size} onDelete={isLeader ? () => run("bf", async () => { await removeFile(f.path); await sb().from("task_files").delete().eq("id", f.id); await loadExtra(); }) : undefined} />)}</div>}
          </>
        ) : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run("save", async () => { const { error } = await sb().from("tasks").update({ title: form.title.trim(), description: form.description.trim(), priority: form.priority, due_date: form.due || null }).eq("id", id); if (error) throw new Error(error.message); setEdit(false); }); }}>
            <input className="field font-bold" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} />
            <textarea className="field min-h-28" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={4000} />
            <div className="grid grid-cols-2 gap-2"><select className="field" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select><input type="date" className="field" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></div>
            <div className="flex gap-2"><button className="btn btn-accent flex-1" disabled={!!busy}>حفظ</button><button type="button" className="btn" onClick={() => setEdit(false)}>إلغاء</button></div>
          </form>
        )}
      </header>

      {mine && (
        <section className="card p-5 space-y-3">
          <div className="flex items-center gap-2"><h2 className="font-extrabold me-auto">شغلك في المهمة</h2><span className={`chip ${STATUS[mine.status].cls}`}><span className="w-2 h-2 rounded-full" style={{ background: STATUS[mine.status].dot }} />{STATUS[mine.status].label}</span></div>
          {mine.feedback && <p className="rounded-xl bg-soft p-3 text-sm leading-relaxed" dir="auto"><b>ملاحظة القائد: </b>{mine.feedback}</p>}
          {mine.status !== "done" ? (
            <>
              <div className="flex flex-wrap gap-2 items-center">
                <button className="btn" onClick={() => pick.current?.click()} disabled={!!busy}><Icon name="upload" size={16} />{busy === "up" ? "بنرفع..." : "ارفع تسليم (ملفات)"}</button>
                <input ref={pick} type="file" multiple className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
              </div>
              {deliveries(uid).length > 0 && <div className="flex flex-wrap gap-2">{deliveries(uid).map((f) => <FileLink key={f.id} path={f.path} name={f.name} size={f.size} onDelete={() => run("df", async () => { await removeFile(f.path); await sb().from("task_files").delete().eq("id", f.id); await loadExtra(); })} />)}</div>}
              <textarea className="field min-h-20" placeholder="ملاحظة للقائد عن اللي عملته (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
              <div className="flex flex-wrap gap-2">
                {mine.status === "todo" && <button className="btn" onClick={() => setStatus(uid, "in_progress")} disabled={!!busy}>بدأت الشغل</button>}
                {mine.status !== "review" && <button className="btn btn-accent" onClick={() => setStatus(uid, "review", { note })} disabled={!!busy}><Icon name="check" size={16} />خلّصت وسلّمت للمراجعة</button>}
                {mine.status === "review" && <><span className="text-sm text-warn font-bold self-center">مستني مراجعة القائد</span><button className="btn" onClick={() => setStatus(uid, "in_progress", { note })} disabled={!!busy}>رجّعها للتنفيذ</button></>}
                {mine.status !== "review" && note !== mine.note && <button className="btn btn-ghost" onClick={() => setStatus(uid, mine.status, { note })}>حفظ الملاحظة</button>}
              </div>
            </>
          ) : <p className="text-ok font-bold text-sm">✓ اتقبل شغلك. تسلم إيدك!</p>}
        </section>
      )}

      <section className="space-y-2">
        <div className="flex items-center"><h2 className="font-extrabold me-auto">المسؤولين ({as.length})</h2>
          {isLeader && unassigned.length > 0 && <select className="field !w-auto !py-1 text-sm" value="" aria-label="إضافة مسؤول" onChange={(e) => { const u = e.target.value; if (u) run("add", async () => { const { error } = await sb().from("task_assignments").insert({ task_id: id, user_id: u, team_id: team!.id }); if (error) throw new Error(error.message); sendPushNotification({ teamId: team!.id, title: `اتكلفت بمهمة: ${task.title}`, body: "افتح المهمة للتفاصيل", url: `/tasks/${id}`, tag: `task-${id}`, toUserIds: [u] }); }); }}><option value="">+ إضافة مسؤول</option>{unassigned.map((m) => <option key={m.user_id} value={m.user_id}>{m.profile.full_name}</option>)}</select>}</div>
        <ul className="space-y-2">{as.map((a) => {
          const m = byId(a.user_id), dl = deliveries(a.user_id);
          return (
            <li key={a.user_id} className="card p-3 space-y-2">
              <div className="flex items-center gap-3"><Avatar name={m?.profile.full_name ?? "?"} id={a.user_id} src={m?.profile.avatar_url} size={34} /><div className="min-w-0 flex-1"><p className="font-bold text-sm truncate">{m?.profile.full_name}</p><p className="text-xs text-muted truncate">{m?.profile.specialty}</p></div>
                <span className={`chip ${STATUS[a.status].cls}`}><span className="w-2 h-2 rounded-full" style={{ background: STATUS[a.status].dot }} />{STATUS[a.status].label}</span>
                {isLeader && <button aria-label="إزالة التكليف" className="p-1 text-muted hover:text-err" onClick={() => run("rm", async () => { await sb().from("task_assignments").delete().eq("task_id", id).eq("user_id", a.user_id); })}><Icon name="close" size={16} /></button>}</div>
              {(a.user_id !== uid || isLeader) && a.note && <p className="text-sm bg-panel2 rounded-xl p-2.5 leading-relaxed" dir="auto"><b>ملاحظته: </b>{a.note}</p>}
              {(a.user_id !== uid || isLeader) && dl.length > 0 && <div className="flex flex-wrap gap-2">{dl.map((f) => <FileLink key={f.id} path={f.path} name={f.name} size={f.size} />)}</div>}
              {(a.user_id !== uid || isLeader) && dl.some((f) => isImage(f.mime, f.name)) && <div className="flex flex-wrap gap-2">{dl.filter((f) => isImage(f.mime, f.name)).slice(0, 3).map((f) => <ImageThumb key={f.id} path={f.path} name={f.name} />)}</div>}
              {isLeader && (a.status === "review" || a.status === "changes" || a.status === "done") && (
                <div className="space-y-2 pt-1">
                  <textarea className="field text-sm min-h-16" placeholder="ملاحظاتك على التسليم" value={fb[a.user_id] ?? a.feedback} onChange={(e) => setFb({ ...fb, [a.user_id]: e.target.value })} maxLength={2000} />
                  <div className="flex gap-2"><button className="btn btn-accent" disabled={!!busy} onClick={() => setStatus(a.user_id, "done", { feedback: fb[a.user_id] ?? a.feedback })}>قبول</button>
                    <button className="btn" disabled={!!busy} onClick={() => setStatus(a.user_id, "changes", { feedback: fb[a.user_id] ?? a.feedback })}>اطلب تعديل</button></div>
                </div>
              )}
              {isLeader && a.status === "todo" && <p className="text-xs text-muted">لسه ما بدأش.</p>}
            </li>
          );
        })}{as.length === 0 && <li className="card p-4 text-sm text-muted">المهمة من غير مسؤول. أضف حد من فوق.</li>}</ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-extrabold">النقاش ({comments.length})</h2>
        <ul className="space-y-2">{comments.map((c) => { const m = byId(c.user_id); return (
          <li key={c.id} className="flex gap-2.5"><Avatar name={m?.profile.full_name ?? "?"} id={c.user_id} src={m?.profile.avatar_url} size={30} />
            <div className="card p-3 flex-1 min-w-0"><p className="text-xs text-muted mb-1"><b className="text-ink">{m?.profile.full_name}</b> · {fmtDate(c.created_at)} {fmtTime(c.created_at)}
              {(c.user_id === uid || isLeader) && <button aria-label="حذف" className="ms-2 text-muted hover:text-err" onClick={async () => { await sb().from("task_comments").delete().eq("id", c.id); loadExtra(); }}><Icon name="trash" size={12} /></button>}</p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap" dir="auto">{c.body}</p></div></li>); })}</ul>
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const body = cmt.trim(); if (!body) return; setCmt(""); const { error } = await sb().from("task_comments").insert({ task_id: id, team_id: team!.id, user_id: uid, body }); if (error) toast(error.message); else { loadExtra(); const meName = byId(uid)?.profile.full_name?.split(" ")[0] || "عضو"; const targets = Array.from(new Set([...as.map((a) => a.user_id), ...members.filter((m) => m.role === "leader").map((m) => m.user_id)])); sendPushNotification({ teamId: team!.id, title: `تعليق من ${meName}: ${task.title}`, body, url: `/tasks/${id}`, tag: `task-cmt-${id}`, toUserIds: targets }); } }}>
          <input className="field" placeholder="اكتب تعليق..." value={cmt} onChange={(e) => setCmt(e.target.value)} maxLength={4000} aria-label="تعليق" />
          <button className="btn btn-accent shrink-0" aria-label="إرسال"><Icon name="send" size={18} /></button>
        </form>
      </section>
    </div>
  );
}
