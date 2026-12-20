"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { toast } from "@/lib/toast";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";

const ACCENTS = ["#B4582B", "#3B6EA8", "#3E8E5A", "#8A5BB5", "#B04A66", "#2F8590", "#A97B25", "#5B6B7B"];

export default function TeamPage() {
  const { team, session, members, assignments, online, isLeader, reload, signOut } = useTeam();
  const uid = session!.user.id, tid = team!.id;
  const router = useRouter();
  const [name, setName] = useState(team!.name), [tag, setTag] = useState(team!.tagline), [busy, setBusy] = useState("");
  const rpc = async (k: string, fn: () => PromiseLike<{ error: any }>, ok?: string) => { setBusy(k); const { error } = await fn(); setBusy(""); if (error) return toast(/leader/i.test(error.message) ? "لازم يفضل في الفريق قائد واحد على الأقل." : error.message); if (ok) toast(ok); await reload(); };
  const bySpec = members.reduce<Record<string, number>>((a, m) => { const s = m.profile.specialty || "غير محدد"; a[s] = (a[s] ?? 0) + 1; return a; }, {});
  const sorted = [...members].sort((a, b) => (a.role === b.role ? a.profile.full_name.localeCompare(b.profile.full_name) : a.role === "leader" ? -1 : 1));

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-extrabold">الفريق</h1><p className="text-muted text-sm mt-1">{members.length} عضو · {online.size} متصل الآن</p></header>

      <section className="card p-4"><p className="text-xs font-bold text-muted mb-2">التخصصات في الفريق</p><div className="flex flex-wrap gap-1.5">{Object.entries(bySpec).map(([s, n]) => <span key={s} className="chip">{s} <b>{n}</b></span>)}</div></section>

      <ul className="grid sm:grid-cols-2 gap-3">{sorted.map((m) => {
        const a = assignments.filter((x) => x.user_id === m.user_id), done = a.filter((x) => x.status === "done").length, open = a.filter((x) => x.status !== "done").length;
        return (
          <li key={m.user_id} className="card p-4 space-y-3">
            <div className="flex items-start gap-3"><Avatar name={m.profile.full_name} id={m.user_id} src={m.profile.avatar_url} size={46} online={online.has(m.user_id)} />
              <div className="min-w-0 flex-1"><p className="font-extrabold flex items-center gap-2 flex-wrap">{m.profile.full_name}{m.role === "leader" && <span className="chip !text-[10px] !py-0 text-accent">قائد</span>}{m.user_id === uid && <span className="chip !text-[10px] !py-0">أنت</span>}</p>
                <p className="text-sm text-accent font-bold">{m.profile.specialty || <span className="text-muted font-normal">لم يحدّد تخصصه</span>}</p></div></div>
            {m.profile.skills.length > 0 && <div className="flex flex-wrap gap-1">{m.profile.skills.map((s) => <span key={s} className="chip !text-[11px] !py-0.5">{s}</span>)}</div>}
            {m.profile.bio && <p className="text-sm text-muted leading-relaxed" dir="auto">{m.profile.bio}</p>}
            <div className="flex items-center gap-3 text-xs text-muted"><span>مفتوحة: <b className="text-ink">{open}</b></span><span>مكتملة: <b className="text-ink">{done}</b></span>
              {m.profile.phone && <a href={`https://wa.me/${m.profile.phone.replace(/\D/g, "").replace(/^0/, "20")}`} target="_blank" rel="noopener noreferrer" className="ms-auto text-accent font-bold">واتساب</a>}</div>
            {isLeader && m.user_id !== uid && (
              <div className="flex gap-2 pt-1 border-t border-line">
                <button className="btn !py-1 text-xs" disabled={!!busy} onClick={() => rpc("role" + m.user_id, () => sb().rpc("set_member_role", { p_team: tid, p_user: m.user_id, p_role: m.role === "leader" ? "member" : "leader" }), m.role === "leader" ? "اتحوّل لعضو" : "اتعيّن قائد")}>{m.role === "leader" ? "إلغاء القيادة" : "تعيين قائد"}</button>
                <button className="btn btn-danger !py-1 text-xs" disabled={!!busy} onClick={() => confirm(`تشيل ${m.profile.full_name} من الفريق؟`) && rpc("rm" + m.user_id, () => sb().rpc("remove_member", { p_team: tid, p_user: m.user_id }), "اتشال من الفريق")}>إزالة</button>
              </div>
            )}
          </li>
        );
      })}</ul>

      {isLeader && (
        <section className="card p-5 space-y-4">
          <h2 className="font-extrabold">إعدادات الفريق (للقائد)</h2>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); rpc("save", () => sb().from("teams").update({ name: name.trim() || team!.name, tagline: tag.trim() }).eq("id", tid), "اتحفظت الإعدادات"); }}>
            <label className="block"><span className="text-xs font-bold text-muted">اسم الفريق</span><input className="field mt-1 font-bold" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></label>
            <label className="block"><span className="text-xs font-bold text-muted">وصف قصير / شعار</span><input className="field mt-1" value={tag} onChange={(e) => setTag(e.target.value)} maxLength={100} placeholder="مثال: مشروع تخرج ميكاترونيكس 2027" /></label>
            <button className="btn btn-accent" disabled={!!busy}>حفظ</button>
          </form>
          <div><p className="text-xs font-bold text-muted mb-2">لون الفريق</p><div className="flex flex-wrap gap-2 items-center">
            {ACCENTS.map((c) => <button key={c} aria-label={c} className="w-8 h-8 rounded-full border-2" style={{ background: c, borderColor: team!.accent === c ? "var(--text)" : "transparent" }} onClick={() => rpc("acc", () => sb().from("teams").update({ accent: c }).eq("id", tid), "اتغيّر اللون")} />)}</div></div>
          <div><p className="text-xs font-bold text-muted mb-2">كود دعوة الأعضاء الجدد</p>
            <div className="flex flex-wrap items-center gap-2"><span className="mono text-lg font-extrabold tracking-widest bg-panel2 rounded-xl px-4 py-2 select-all">{team!.invite_code}</span>
              <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(team!.invite_code); toast("اتنسخ الكود"); } catch { toast("تعذّر النسخ"); } }}><Icon name="copy" size={16} />نسخ</button>
              <button className="btn" disabled={!!busy} onClick={() => confirm("الكود القديم هيبطل. متأكد؟") && rpc("inv", () => sb().rpc("regenerate_invite", { p_team: tid }), "اتولّد كود جديد")}>كود جديد</button></div>
            <p className="text-xs text-muted mt-2">أي حد معاه الكود وعنده حساب يقدر ينضم. غيّره لو اتسرّب.</p></div>
        </section>
      )}

      <button className="btn btn-danger" onClick={() => { if (confirm("هتغادر الفريق؟ مهامك هتتشال.")) rpc("leave", () => sb().rpc("remove_member", { p_team: tid, p_user: uid }), "غادرت الفريق").then(() => { router.push("/"); }); }}>مغادرة الفريق</button>
      <button className="btn ms-2" onClick={signOut}><Icon name="logout" size={16} />تسجيل خروج</button>
    </div>
  );
}
