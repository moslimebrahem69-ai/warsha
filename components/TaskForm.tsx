"use client";
import { useRef, useState } from "react";
import { useTeam } from "@/lib/team";
import { createTask } from "@/lib/tasksapi";
import { toast } from "@/lib/toast";
import { sendPushNotification } from "@/lib/push";
import { PRIORITY } from "@/lib/brand";
import { fmtSize } from "@/lib/utils";
import Modal from "./Modal";
import Icon from "./Icon";
import AssigneePicker from "./AssigneePicker";

export default function TaskForm({ onClose }: { onClose: () => void }) {
  const { team, session, reload } = useTeam();
  const [title, setTitle] = useState(""), [desc, setDesc] = useState(""), [priority, setPriority] = useState("normal"), [due, setDue] = useState("");
  const [assignees, setAssignees] = useState<string[] | "all">("all");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const pick = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setErr("اكتب عنوان المهمة.");
    if (assignees !== "all" && !assignees.length) return setErr("اختار حد أو «الكل».");
    setBusy(true); setErr("");
    try { await createTask({ teamId: team!.id, userId: session!.user.id, title, description: desc, priority, dueDate: due, assignees, files }); toast("اتنشرت المهمة"); sendPushNotification({ teamId: team!.id, title: `مهمة جديدة: ${title.trim()}`, body: desc.trim() || "افتح المهمة للتفاصيل", url: "/tasks", tag: "task-new", toUserIds: assignees === "all" ? undefined : assignees }); await reload(); onClose(); }
    catch (e: any) { setErr(e?.message || "حدث خطأ"); } finally { setBusy(false); }
  }
  return (
    <Modal title="مهمة جديدة" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <input className="field font-bold" placeholder="عنوان المهمة" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} autoFocus />
        <textarea className="field min-h-32" placeholder="التفاصيل: المطلوب بالظبط، ومعيار القبول، وأي ملاحظات..." value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={4000} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="text-xs font-bold text-muted">الأولوية</span><select className="field mt-1" value={priority} onChange={(e) => setPriority(e.target.value)}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
          <label className="block"><span className="text-xs font-bold text-muted">آخر موعد</span><input type="date" className="field mt-1" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        </div>
        <div><p className="text-xs font-bold text-muted mb-1.5">مين المسؤول؟</p><AssigneePicker value={assignees} onChange={setAssignees} /></div>
        <div>
          <button type="button" className="btn" onClick={() => pick.current?.click()}><Icon name="clip" size={16} />إرفاق ملفات (مراجع، رسومات...)</button>
          <input ref={pick} type="file" multiple className="hidden" onChange={(e) => { setFiles((f) => [...f, ...Array.from(e.target.files ?? [])].slice(0, 10)); e.target.value = ""; }} />
          {files.length > 0 && <ul className="mt-2 space-y-1">{files.map((f, i) => <li key={i} className="flex items-center gap-2 text-sm"><span className="truncate flex-1" dir="auto">{f.name}</span><span className="text-xs text-muted">{fmtSize(f.size)}</span><button type="button" onClick={() => setFiles((x) => x.filter((_, k) => k !== i))} aria-label="إزالة" className="text-muted"><Icon name="close" size={14} /></button></li>)}</ul>}
        </div>
        {err && <p role="alert" className="text-sm text-err">{err}</p>}
        <button className="btn btn-accent w-full" disabled={busy}>{busy ? "بننشر..." : "انشر المهمة"}</button>
      </form>
    </Modal>
  );
}
