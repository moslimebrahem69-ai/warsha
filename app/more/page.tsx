"use client";
import { useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { LINKS, SPECIALTIES } from "@/lib/brand";
import { toast } from "@/lib/toast";
import Icon from "@/components/Icon";
import InstallButton from "@/components/InstallButton";

export default function More() {
  const { profile, session, reload, signOut } = useTeam();
  const [f, setF] = useState({ full_name: profile?.full_name ?? "", specialty: profile?.specialty ?? "", skills: (profile?.skills ?? []).join("، "), bio: profile?.bio ?? "", phone: profile?.phone ?? "" });
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<string>(() => { try { return JSON.parse(localStorage.getItem("warsha-theme") || '"auto"'); } catch { return "auto"; } });
  const pickTheme = (t: string) => { setTheme(t); try { localStorage.setItem("warsha-theme", JSON.stringify(t)); } catch {} window.dispatchEvent(new Event("warsha-theme")); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.full_name.trim().length < 3) return toast("اكتب اسمك الكامل.");
    setBusy(true);
    const skills = f.skills.split(/[،,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
    const { error } = await sb().from("profiles").update({ full_name: f.full_name.trim(), specialty: f.specialty.trim(), skills, bio: f.bio.trim(), phone: f.phone.trim() }).eq("id", session!.user.id);
    setBusy(false);
    if (error) return toast(error.message);
    toast("اتحفظ ملفك"); await reload();
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <h1 className="text-2xl font-extrabold">المزيد</h1>
      <div className="grid grid-cols-2 gap-3 md:hidden">
        <Link href="/projects" className="card p-4 flex items-center gap-3 font-bold"><span className="text-accent"><Icon name="projects" /></span>المشاريع</Link>
        <Link href="/team" className="card p-4 flex items-center gap-3 font-bold"><span className="text-accent"><Icon name="team" /></span>الفريق</Link>
      </div>

      <form onSubmit={save} className="card p-5 space-y-4">
        <h2 className="font-extrabold">ملفك الشخصي</h2>
        <label className="block"><span className="text-xs font-bold text-muted">الاسم الكامل</span><input className="field mt-1" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} maxLength={80} /></label>
        <div><span className="text-xs font-bold text-muted">تخصصك / مجالك في المشروع</span>
          <input className="field mt-1" value={f.specialty} onChange={(e) => setF({ ...f, specialty: e.target.value })} maxLength={60} placeholder="اكتب تخصصك أو اختار من تحت" />
          <div className="flex flex-wrap gap-1.5 mt-2">{SPECIALTIES.map((s) => <button type="button" key={s} className="chip" aria-pressed={f.specialty === s} onClick={() => setF({ ...f, specialty: s })}>{s}</button>)}</div></div>
        <label className="block"><span className="text-xs font-bold text-muted">مهاراتك (افصل بفاصلة)</span><input className="field mt-1" value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} placeholder="Arduino، SolidWorks، Python" /></label>
        <label className="block"><span className="text-xs font-bold text-muted">نبذة عنك</span><textarea className="field mt-1 min-h-20" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={400} /></label>
        <label className="block"><span className="text-xs font-bold text-muted">رقم واتساب (اختياري، بيظهر للفريق)</span><input className="field mt-1" dir="ltr" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={20} /></label>
        <button className="btn btn-accent" disabled={busy}>{busy ? "بنحفظ..." : "حفظ"}</button>
      </form>

      <section className="card p-5"><h2 className="font-extrabold mb-3">المظهر</h2><div className="flex gap-1.5">{[["auto", "تلقائي"], ["light", "فاتح"], ["dark", "داكن"]].map(([id, l]) => <button key={id} className="chip" aria-pressed={theme === id} onClick={() => pickTheme(id)}>{l}</button>)}</div></section>
      <section className="card p-5 space-y-3"><h2 className="font-extrabold">تثبيت التطبيق</h2><InstallButton /></section>

      <section className="card p-5 space-y-2"><h2 className="font-extrabold">حسابك</h2><p className="text-sm text-muted" dir="ltr">{session?.user.email}</p><button className="btn" onClick={signOut}><Icon name="logout" size={16} />تسجيل خروج</button></section>
      <section className="card p-5"><h2 className="font-extrabold mb-2">الخصوصية</h2><ul className="text-sm text-muted leading-loose list-disc ms-5"><li>المنصة خاصة بأعضاء الفريق بس، وكل البيانات والملفات محمية بصلاحيات على مستوى قاعدة البيانات.</li><li>المساعد الذكي بيبعت النصوص والملفات اللي بتختارها لـ Google Gemini للمعالجة. متبعتش بيانات حساسة.</li><li>القائد يقدر يشوف ويحذف المحتوى العام للفريق (المهام، الملفات، الشات العام)، والرسائل الخاصة بين عضوين مش بتظهر لغيرهم.</li></ul></section>
      <p className="text-center text-sm text-muted pb-4">تطوير: مسلم إبراهيم · {Object.entries(LINKS).map(([k, v], i) => <span key={k}>{i ? " · " : ""}<a href={v} target="_blank" rel="noopener noreferrer" className="underline capitalize">{k}</a></span>)}</p>
    </div>
  );
}
