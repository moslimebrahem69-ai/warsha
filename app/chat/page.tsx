"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { uploadFile, removeFile } from "@/lib/files";
import { fmtDate, fmtTime } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { sendPushNotification } from "@/lib/push";
import type { Msg } from "@/lib/types";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import { FileLink, ImageThumb, isImage } from "@/components/FileLink";

export default function Chat() {
  const { team, session, members, online, unread, markRead, setActiveChannel, byId, isLeader } = useTeam();
  const uid = session!.user.id, tid = team!.id;
  const [chan, setChan] = useState("general"), [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null), pick = useRef<HTMLInputElement>(null), chanRef = useRef(chan);
  chanRef.current = chan;
  const other = chan.startsWith("dm:") ? chan.slice(3) : null;

  const belongs = useCallback((m: Msg) => {
    const c = chanRef.current;
    if (c === "general") return m.to_user === null;
    const o = c.slice(3);
    return (m.sender === uid && m.to_user === o) || (m.sender === o && m.to_user === uid);
  }, [uid]);

  const load = useCallback(async () => {
    let q = sb().from("messages").select("*").eq("team_id", tid).order("created_at", { ascending: false }).limit(100);
    q = chan === "general" ? q.is("to_user", null) : q.or(`and(sender.eq.${uid},to_user.eq.${other}),and(sender.eq.${other},to_user.eq.${uid})`);
    const { data } = await q;
    setMsgs(((data ?? []) as Msg[]).reverse());
  }, [tid, chan, uid, other]);

  useEffect(() => { load(); setActiveChannel(chan); markRead(chan); return () => setActiveChannel(null); }, [chan, load, markRead, setActiveChannel]);
  useEffect(() => {
    const ch = sb().channel(`chat-${tid}-${uid}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `team_id=eq.${tid}` }, (pl: any) => {
        const m = pl.new as Msg;
        if (belongs(m)) { setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m])); if (m.sender !== uid) markRead(chanRef.current); }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (pl: any) => { const id = pl.old?.id; if (id) setMsgs((x) => x.filter((m) => m.id !== id)); })
      .subscribe();
    return () => { sb().removeChannel(ch); };
  }, [tid, uid, belongs, markRead]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs.length, chan]);

  async function send(extra?: { file_path: string; file_name: string; file_mime: string }) {
    const body = text.trim();
    if (!body && !extra) return;
    setText("");
    const { data, error } = await sb().from("messages").insert({ team_id: tid, sender: uid, to_user: other, body, ...extra }).select("*").single();
    if (error) { toast(error.message); setText(body); return; }
    setMsgs((x) => (x.some((y) => y.id === (data as Msg).id) ? x : [...x, data as Msg]));
    const senderName = byId(uid)?.profile.full_name?.split(" ")[0] || "عضو";
    sendPushNotification({ teamId: tid, title: other ? `رسالة من ${senderName}` : `${senderName} في الشات العام`, body: body || (extra?.file_name ? `ملف: ${extra.file_name}` : "رسالة جديدة"), url: "/chat", tag: other ? `dm-${uid}` : "chat-general", toUserIds: other ? [other] : undefined });
  }
  async function sendFile(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    try { for (const f of Array.from(list).slice(0, 5)) { const up = await uploadFile(tid, "chat", f); await send({ file_path: up.path, file_name: up.name, file_mime: up.mime }); } }
    catch (e: any) { toast(e?.message || "تعذّر الرفع"); } finally { setBusy(false); if (pick.current) pick.current.value = ""; }
  }
  const title = other ? byId(other)?.profile.full_name ?? "رسائل خاصة" : "الشات العام";
  const others = members.filter((m) => m.user_id !== uid);

  return (
    <div className="md:grid md:grid-cols-[260px_1fr] md:gap-4 h-[calc(100dvh-7.5rem)] md:h-[calc(100dvh-4rem)]">
      <aside className={`${open ? "hidden" : "block"} md:block card overflow-auto thin p-2 space-y-1 h-full`}>
        <button className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-start ${chan === "general" ? "bg-soft" : "hover:bg-panel2"}`} onClick={() => { setChan("general"); setOpen(true); }}>
          <span className="grid place-items-center w-9 h-9 rounded-full bg-accent text-accent-fg"><Icon name="team" size={18} /></span><span className="font-bold flex-1">الشات العام</span>
          {!!unread.general && <span className="text-xs rounded-full bg-accent text-accent-fg px-2">{unread.general}</span>}</button>
        <p className="text-[11px] font-bold text-muted px-2 pt-2">رسائل خاصة</p>
        {others.map((m) => (
          <button key={m.user_id} className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-start ${chan === `dm:${m.user_id}` ? "bg-soft" : "hover:bg-panel2"}`} onClick={() => { setChan(`dm:${m.user_id}`); setOpen(true); }}>
            <Avatar name={m.profile.full_name} id={m.user_id} src={m.profile.avatar_url} size={36} online={online.has(m.user_id)} />
            <span className="min-w-0 flex-1"><span className="block font-bold text-sm truncate">{m.profile.full_name}</span><span className="block text-[11px] text-muted truncate">{m.profile.specialty}</span></span>
            {!!unread[`dm:${m.user_id}`] && <span className="text-xs rounded-full bg-accent text-accent-fg px-2">{unread[`dm:${m.user_id}`]}</span>}</button>
        ))}
        {others.length === 0 && <p className="text-xs text-muted p-2">لسه مفيش أعضاء تانيين.</p>}
      </aside>

      <section className={`${open ? "flex" : "hidden"} md:flex card flex-col overflow-hidden h-full`}>
        <header className="flex items-center gap-2 p-3 border-b border-line">
          <button className="md:hidden p-1" onClick={() => setOpen(false)} aria-label="رجوع"><span className="inline-block rotate-180"><Icon name="back" /></span></button>
          {other ? <Avatar name={title} id={other} src={byId(other)?.profile.avatar_url} size={32} online={online.has(other)} /> : <span className="grid place-items-center w-8 h-8 rounded-full bg-accent text-accent-fg"><Icon name="team" size={16} /></span>}
          <div><p className="font-extrabold leading-tight">{title}</p><p className="text-[11px] text-muted">{other ? (online.has(other) ? "متصل الآن" : "غير متصل") : `${online.size} متصل من ${members.length}`}</p></div>
        </header>
        <div className="flex-1 min-h-0 overflow-auto thin p-3 space-y-1.5">
          {msgs.length === 0 && <p className="text-center text-sm text-muted py-10">ابدأ المحادثة.</p>}
          {msgs.map((m, i) => {
            const mine = m.sender === uid, p = msgs[i - 1], newDay = !p || new Date(p.created_at).toDateString() !== new Date(m.created_at).toDateString();
            const sm = byId(m.sender), showName = !mine && !other && (!p || p.sender !== m.sender || newDay);
            return (
              <div key={m.id}>
                {newDay && <p className="text-center text-[11px] text-muted my-2">{fmtDate(m.created_at, { weekday: "long", day: "numeric", month: "long" })}</p>}
                <div className={`flex ${mine ? "justify-start" : "justify-end"} group`}>
                  {/* في RTL: justify-start = يمين = رسائلي */}
                  <div className={`max-w-[82%] rounded-2xl px-3 py-2 ${mine ? "bg-accent text-accent-fg" : "bg-panel2"}`}>
                    {showName && <p className="text-[11px] font-extrabold mb-0.5 opacity-80">{sm?.profile.full_name}</p>}
                    {m.file_path && (isImage(m.file_mime, m.file_name) ? <ImageThumb path={m.file_path} name={m.file_name ?? ""} /> : <FileLink path={m.file_path} name={m.file_name ?? "ملف"} />)}
                    {m.body && <p className="text-[0.92rem] leading-relaxed whitespace-pre-wrap break-words" dir="auto">{m.body}</p>}
                    <p className="text-[10px] opacity-60 mt-0.5 flex items-center gap-2">{fmtTime(m.created_at)}
                      {(mine || (isLeader && !m.to_user)) && <button aria-label="حذف" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={async () => { if (confirm("تحذف الرسالة؟")) { if (m.file_path) await removeFile(m.file_path); await sb().from("messages").delete().eq("id", m.id); setMsgs((x) => x.filter((y) => y.id !== m.id)); } }}><Icon name="trash" size={12} /></button>}</p>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={end} />
        </div>
        <form className="flex items-end gap-2 p-2.5 border-t border-line" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <button type="button" className="btn !px-3 shrink-0" aria-label="إرفاق" onClick={() => pick.current?.click()} disabled={busy}><Icon name="clip" size={18} /></button>
          <input ref={pick} type="file" multiple className="hidden" onChange={(e) => sendFile(e.target.files)} />
          <textarea className="field !py-2 max-h-28 min-h-11" rows={1} placeholder="اكتب رسالة..." value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} aria-label="الرسالة"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth >= 768) { e.preventDefault(); send(); } }} />
          <button className="btn btn-accent shrink-0 !px-3" disabled={!text.trim()} aria-label="إرسال"><Icon name="send" size={18} /></button>
        </form>
      </section>
    </div>
  );
}
