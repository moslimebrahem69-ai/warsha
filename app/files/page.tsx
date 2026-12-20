"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { uploadFile, removeFile, signedUrl } from "@/lib/files";
import { fmtDate, fmtSize } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { sendPushNotification } from "@/lib/push";
import type { FileRow } from "@/lib/types";
import Icon from "@/components/Icon";
import Avatar from "@/components/Avatar";
import { isImage } from "@/components/FileLink";

const FOLDERS = ["عام", "تقارير", "تصميم", "كود", "مراجع", "عروض"];

export default function Files() {
  const { team, session, isLeader, byId } = useTeam();
  const uid = session!.user.id, tid = team!.id;
  const [rows, setRows] = useState<FileRow[]>([]), [folder, setFolder] = useState(""), [q, setQ] = useState(""), [upFolder, setUpFolder] = useState("عام"), [busy, setBusy] = useState(""), [drag, setDrag] = useState(false);
  const pick = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => { const { data } = await sb().from("files").select("*").eq("team_id", tid).order("created_at", { ascending: false }); setRows((data ?? []) as FileRow[]); }, [tid]);
  useEffect(() => {
    load();
    const ch = sb().channel(`files-${tid}`).on("postgres_changes", { event: "*", schema: "public", table: "files", filter: `team_id=eq.${tid}` }, load).subscribe();
    return () => { sb().removeChannel(ch); };
  }, [tid, load]);

  const folders = useMemo(() => Array.from(new Set([...FOLDERS, ...rows.map((r) => r.folder)])), [rows]);
  const shown = rows.filter((r) => (!folder || r.folder === folder) && (!q || r.name.toLowerCase().includes(q.toLowerCase())));

  async function upload(list: FileList | File[] | null) {
    if (!list || busy) return;
    for (const f of Array.from(list).slice(0, 15)) {
      try {
        setBusy(f.name);
        const up = await uploadFile(tid, "files", f);
        const { error } = await sb().from("files").insert({ team_id: tid, uploader: uid, name: up.name, path: up.path, size: up.size, mime: up.mime, folder: upFolder });
        if (error) throw new Error(error.message);
        const meName = byId(uid)?.profile.full_name?.split(" ")[0] || "عضو";
        sendPushNotification({ teamId: tid, title: `ملف جديد من ${meName}`, body: `${up.name} (مجلد: ${upFolder})`, url: "/files", tag: "files" });
      } catch (e: any) { toast(e?.message || `فشل رفع ${f.name}`); }
    }
    setBusy(""); if (pick.current) pick.current.value = ""; load();
  }
  const open = async (r: FileRow, dl = false) => { try { const u = await signedUrl(r.path, dl ? r.name : undefined); window.open(u, "_blank", "noopener"); } catch (e: any) { toast(e?.message || "تعذّر فتح الملف"); } };
  const ext = (n: string) => (n.split(".").pop() || "").slice(0, 4).toUpperCase();

  return (
    <div className="space-y-4" onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}>
      <header className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold me-auto">ملفات الفريق</h1>
        <select className="field !w-auto !py-1.5 text-sm" value={upFolder} onChange={(e) => setUpFolder(e.target.value)} aria-label="المجلد">{folders.map((f) => <option key={f}>{f}</option>)}</select>
        <button className="btn btn-accent" onClick={() => pick.current?.click()} disabled={!!busy}><Icon name="upload" size={16} />{busy ? "بنرفع..." : "رفع ملفات"}</button>
        <input ref={pick} type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} /></header>
      {drag && <div className="card p-6 text-center border-dashed border-accent bg-soft font-bold">سيب الملفات هنا علشان ترفعها لمجلد «{upFolder}»</div>}
      {busy && <p className="text-sm text-muted" role="status">{busy}</p>}

      <div className="flex flex-wrap items-center gap-2"><div className="scroll-x flex gap-1.5"><button className="chip shrink-0" aria-pressed={!folder} onClick={() => setFolder("")}>الكل <span className="opacity-70">{rows.length}</span></button>
        {folders.map((f) => <button key={f} className="chip shrink-0" aria-pressed={folder === f} onClick={() => setFolder(f)}>{f} <span className="opacity-70">{rows.filter((r) => r.folder === f).length}</span></button>)}</div>
        <input className="field !w-auto !py-1 text-sm flex-1 min-w-32" placeholder="بحث..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="بحث" /></div>

      {shown.length === 0 ? <p className="card p-8 text-center text-muted">{rows.length ? "مفيش نتائج." : "لسه مفيش ملفات. ارفع أول ملف (حتى 50MB)."}</p> : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{shown.map((r) => { const u = byId(r.uploader); return (
          <li key={r.id} className="card p-3 flex items-start gap-3">
            <button onClick={() => open(r)} className="grid place-items-center w-12 h-12 rounded-xl bg-soft text-accent font-extrabold text-xs shrink-0" aria-label={`فتح ${r.name}`}>{isImage(r.mime, r.name) ? <Icon name="files" size={22} /> : ext(r.name) || <Icon name="file" />}</button>
            <div className="min-w-0 flex-1"><button onClick={() => open(r)} className="font-bold text-sm truncate block max-w-full text-start" dir="auto">{r.name}</button>
              <p className="text-[11px] text-muted flex items-center gap-1.5 mt-0.5"><Avatar name={u?.profile.full_name ?? "?"} id={r.uploader} src={u?.profile.avatar_url} size={16} />{u?.profile.full_name?.split(" ")[0]} · {fmtSize(r.size)} · {fmtDate(r.created_at)}</p>
              <span className="chip !text-[10px] !py-0 mt-1.5">{r.folder}</span></div>
            <div className="flex flex-col">
              <button aria-label="تحميل" className="p-1 text-muted hover:text-accent" onClick={() => open(r, true)}><Icon name="download" size={16} /></button>
              {(r.uploader === uid || isLeader) && <button aria-label="حذف" className="p-1 text-muted hover:text-err" onClick={async () => { if (confirm(`تحذف ${r.name}؟`)) { await removeFile(r.path); await sb().from("files").delete().eq("id", r.id); load(); } }}><Icon name="trash" size={16} /></button>}
            </div>
          </li>); })}</ul>
      )}
    </div>
  );
}
