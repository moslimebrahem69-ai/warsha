"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { BRAND } from "@/lib/brand";

export default function Onboarding() {
  const { profile, reload, signOut } = useTeam();
  const [code, setCode] = useState(""), [name, setName] = useState(BRAND.defaultTeam);
  const [busy, setBusy] = useState(""), [err, setErr] = useState("");

  async function rpc(kind: "join" | "create") {
    setErr(""); setBusy(kind);
    try {
      const { error } = kind === "join" ? await sb().rpc("join_team", { p_code: code }) : await sb().rpc("create_team", { p_name: name });
      if (error) throw error;
      await reload();
    } catch (e: any) {
      const m = String(e?.message || "");
      setErr(/invalid invite/i.test(m) ? "كود الدعوة غلط. اتأكد منه مع القائد." : /already in a team/i.test(m) ? "إنت داخل فريق بالفعل." : m || "حدث خطأ");
    } finally { setBusy(""); }
  }
  return (
    <div className="min-h-dvh grid place-items-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center"><img src="/icons/icon-192.png" alt="" className="w-16 h-16 rounded-2xl mx-auto mb-3" /><h1 className="text-2xl font-extrabold">أهلاً {profile?.full_name?.split(" ")[0]}</h1><p className="text-muted text-sm mt-1">آخر خطوة: ادخل الفريق</p></div>
        <section className="card p-5 space-y-3">
          <h2 className="font-extrabold">عندي كود دعوة</h2>
          <input className="field mono text-center tracking-widest" placeholder="كود الدعوة" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} />
          <button className="btn btn-accent w-full" onClick={() => rpc("join")} disabled={!!busy || code.trim().length < 4}>{busy === "join" ? "لحظة..." : "انضم للفريق"}</button>
        </section>
        <section className="card p-5 space-y-3">
          <h2 className="font-extrabold">أنشئ فريق جديد</h2>
          <p className="text-xs text-muted leading-relaxed">للشخص اللي بيجهّز المنصة بس. اللي بينشئ الفريق بيبقى قائد، وتقدر تنقل القيادة لحد تاني بعد كده من صفحة «الفريق».</p>
          <input className="field" placeholder="اسم الفريق" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <button className="btn w-full" onClick={() => rpc("create")} disabled={!!busy || !name.trim()}>{busy === "create" ? "لحظة..." : "أنشئ الفريق"}</button>
        </section>
        {err && <p role="alert" className="text-sm text-err text-center">{err}</p>}
        <button className="block mx-auto text-sm text-muted underline" onClick={signOut}>تسجيل خروج</button>
      </div>
    </div>
  );
}
