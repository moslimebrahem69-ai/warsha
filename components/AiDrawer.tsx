"use client";
import { useEffect, useRef, useState } from "react";
import { useTeam } from "@/lib/team";
import { sb } from "@/lib/supabase";
import { callAi } from "@/lib/ai";
import { ingestFile, resizeImage } from "@/lib/ingest";
import { toast } from "@/lib/toast";
import Icon from "./Icon";
import BreakdownModal from "./BreakdownModal";

type M = { role: "user" | "ai"; text: string };

export default function AiDrawer({ onClose }: { onClose: () => void }) {
  const { team, session, members, isLeader } = useTeam();
  const uid = session!.user.id, tid = team!.id;
  const [msgs, setMsgs] = useState<M[]>([]);
  const [q, setQ] = useState(""), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const [files, setFiles] = useState<{ name: string; text: string }[]>([]);
  const [img, setImg] = useState<{ b64: string; thumb: string } | null>(null);
  const [modal, setModal] = useState<null | "breakdown" | "extract">(null);
  const end = useRef<HTMLDivElement>(null), pick = useRef<HTMLInputElement>(null);

  useEffect(() => {
    sb().from("ai_messages").select("role,content").eq("team_id", tid).eq("user_id", uid).order("created_at", { ascending: false }).limit(30)
      .then(({ data }) => setMsgs((data ?? []).reverse().map((m: any) => ({ role: m.role, text: m.content }))));
  }, [tid, uid]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs.length, busy]);

  const save = (role: "user" | "ai", content: string) => { void sb().from("ai_messages").insert({ team_id: tid, user_id: uid, role, content: content.slice(0, 20000) }); };
  const push = (m: M, persist = true) => { setMsgs((x) => [...x, m]); if (persist) save(m.role, m.text); };

  async function send(text?: string) {
    const message = (text ?? q).trim();
    if ((!message && !img) || busy) return;
    const history = msgs;
    setQ(""); setErr(""); setBusy("chat");
    push({ role: "user", text: img ? `${message}\n(مرفق صورة)` : message });
    try {
      const r = await callAi("assistant", { message: message || "اشرح الصورة دي", history, files, image: img ? { mime: "image/jpeg", data: img.b64 } : undefined });
      push({ role: "ai", text: r.answer }); setImg(null);
    } catch (e: any) { setErr(e?.message || "حدث خطأ"); } finally { setBusy(""); }
  }

  async function summarizeChat() {
    setBusy("sum"); setErr("");
    try {
      const { data } = await sb().from("messages").select("sender,body,created_at").eq("team_id", tid).is("to_user", null).neq("body", "").order("created_at", { ascending: false }).limit(100);
      if (!data?.length) throw new Error("مفيش رسائل في الشات العام لسه.");
      const name = (id: string) => members.find((m) => m.user_id === id)?.profile.full_name ?? "عضو";
      const r = await callAi("summarize_chat", { messages: [...data].reverse().map((m: any) => ({ name: name(m.sender), body: m.body })) });
      const text = `**ملخص الشات**\n${r.summary}${r.decisions.length ? `\n\n**القرارات**\n${r.decisions.map((d: string) => `• ${d}`).join("\n")}` : ""}${r.actionItems.length ? `\n\n**المطلوب**\n${r.actionItems.map((d: string) => `• ${d}`).join("\n")}` : ""}`;
      push({ role: "ai", text });
    } catch (e: any) { setErr(e?.message || "حدث خطأ"); } finally { setBusy(""); }
  }

  async function attach(list: FileList | null) {
    if (!list?.length) return;
    for (const f of Array.from(list).slice(0, 4)) {
      try {
        setBusy("file");
        if (f.type.startsWith("image/")) setImg(await resizeImage(f));
        else { const r = await ingestFile(f, () => {}); setFiles((x) => [...x, { name: f.name, text: r.text }].slice(0, 4)); }
      } catch (e: any) { setErr(e?.message || "تعذّر قراءة الملف"); }
    }
    setBusy(""); if (pick.current) pick.current.value = "";
  }

  const QUICK = [["لخّص نقاش الشات", summarizeChat], ["اقترح مهام من نص", () => setModal("extract")], ["قسّم هدف لمهام", () => setModal("breakdown")]] as const;

  return (
    <div className="fixed inset-0 z-[70] bg-black/45 flex justify-start" onClick={onClose}>
      <aside className="sheet bg-bg border-e border-line w-full md:w-[440px] h-dvh flex flex-col" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="المساعد الذكي">
        <header className="flex items-center gap-2 p-3 border-b border-line bg-panel pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className="grid place-items-center w-9 h-9 rounded-xl bg-accent text-accent-fg"><Icon name="sparkle" size={18} /></span>
          <div className="me-auto"><p className="font-extrabold leading-tight">المساعد الذكي</p><p className="text-[11px] text-muted">بيعرف فريقك وتخصصاتكم ومهامكم</p></div>
          <button onClick={onClose} aria-label="إغلاق" className="p-2"><Icon name="close" /></button>
        </header>
        <div className="scroll-x flex gap-2 px-3 py-2 border-b border-line shrink-0">
          {QUICK.map(([l, fn]) => <button key={l} className="chip shrink-0" disabled={!!busy} onClick={() => fn()}>{l}</button>)}
        </div>
        <div className="flex-1 min-h-0 overflow-auto thin p-3 space-y-3">
          {msgs.length === 0 && <div className="card p-4 text-sm text-muted leading-relaxed">اسألني عن أي حاجة في مشروعكم: فكرة، حساب، مشكلة في كود أو دايرة، خطة، أو ارفع ملف (PDF أو Word أو صورة) وهقراه وأساعدك فيه. تقدر كمان تلخّص الشات أو تستخرج مهام من محضر اجتماع. {isLeader ? "ولأنك قائد، تقدر تنشر المهام المقترحة مباشرة." : ""}</div>}
          {msgs.map((m, i) => <div key={i} className={`rounded-2xl p-3 text-[0.95rem] leading-loose whitespace-pre-wrap ${m.role === "user" ? "bg-accent text-accent-fg me-8" : "card ms-6"}`} dir="auto">{m.text.replace(/\*\*(.+?)\*\*/g, "$1")}</div>)}
          {busy && <div className="card ms-6 p-3 text-muted flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-accent animate-pulse" />{busy === "file" ? "بنقرا الملف..." : "بنفكر..."}</div>}
          {err && <p role="alert" className="text-sm rounded-xl border border-line bg-panel p-3 text-err">{err}</p>}
          <div ref={end} />
        </div>
        <form className="p-3 border-t border-line bg-panel space-y-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onSubmit={(e) => { e.preventDefault(); send(); }}>
          {(files.length > 0 || img) && (
            <div className="flex flex-wrap gap-1.5">
              {img && <span className="chip"><img src={img.thumb} alt="" className="w-5 h-5 rounded object-cover" />صورة<button type="button" onClick={() => setImg(null)} aria-label="إزالة"><Icon name="close" size={12} /></button></span>}
              {files.map((f, i) => <span key={i} className="chip max-w-[12rem]"><span className="truncate" dir="auto">{f.name}</span><button type="button" onClick={() => setFiles((x) => x.filter((_, k) => k !== i))} aria-label="إزالة"><Icon name="close" size={12} /></button></span>)}
            </div>
          )}
          <div className="flex items-end gap-2">
            <button type="button" className="btn !px-3 shrink-0" aria-label="إرفاق" onClick={() => pick.current?.click()}><Icon name="clip" size={18} /></button>
            <input ref={pick} type="file" multiple accept=".pdf,.docx,.pptx,.txt,.md,.csv,.json,image/*" className="hidden" onChange={(e) => attach(e.target.files)} />
            <textarea className="field !py-2 max-h-32 min-h-11" rows={1} placeholder="اكتب سؤالك..." value={q} onChange={(e) => setQ(e.target.value)} maxLength={3000} aria-label="الرسالة" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth >= 768) { e.preventDefault(); send(); } }} />
            <button className="btn btn-accent shrink-0 !px-3" disabled={!!busy || (!q.trim() && !img)} aria-label="إرسال"><Icon name="send" size={18} /></button>
          </div>
        </form>
      </aside>
      {modal && <BreakdownModal mode={modal} onClose={() => setModal(null)} />}
    </div>
  );
}
