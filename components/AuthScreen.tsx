"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase";
import { BRAND } from "@/lib/brand";
import Icon from "./Icon";

const msg = (m: string) =>
  /invalid login/i.test(m)
    ? "الإيميل أو كلمة المرور غلط."
    : /already registered|already been registered/i.test(m)
    ? "الإيميل ده مسجّل قبل كده. جرّب تسجيل الدخول."
    : /password.*(short|least)/i.test(m)
    ? "كلمة المرور لازم تكون 6 حروف على الأقل."
    : /email.*not confirmed/i.test(m)
    ? "لازم تأكد الإيميل الأول من الرسالة اللي وصلتك."
    : /rate limit/i.test(m)
    ? "محاولات كتير، جرّب بعد شوية."
    : m;

export default function AuthScreen() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setInfo("");
    if (mode === "up" && name.trim().length < 3) return setErr("اكتب اسمك الكامل.");
    if (pass.length < 6) return setErr("كلمة المرور لازم تكون 6 حروف على الأقل.");
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password: pass });
        if (error) throw error;
      } else {
        const { data, error } = await sb().auth.signUp({
          email: email.trim(),
          password: pass,
          options: { data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo("اتعمل الحساب. لو الموقع طلب تأكيد الإيميل، افتح الرسالة اللي وصلتك وأكّده، وبعدين سجّل دخول.");
        }
      }
    } catch (e: any) {
      setErr(msg(e?.message || "حدث خطأ"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-5 relative overflow-hidden">
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none absolute -top-24 w-80 h-80 rounded-full opacity-20 blur-3xl"
        style={{ background: "var(--accent)" }}
      />

      <div className="relative w-full max-w-sm">
        <div className="text-center mb-7">
          <img
            src="/icons/icon-192.png"
            alt={BRAND.name}
            className="w-18 h-18 rounded-[22px] mx-auto mb-4 shadow-xl"
            style={{ width: 72, height: 72 }}
          />
          <h1 className="text-3xl font-extrabold tracking-tight">{BRAND.name}</h1>
          <p className="text-muted text-sm mt-1">مساحة عمل فريقك في مكان واحد</p>
        </div>

        <form onSubmit={submit} className="card p-5 space-y-3.5">
          <div className="grid grid-cols-2 gap-1 bg-panel2 rounded-2xl p-1" role="tablist">
            {([["in", "تسجيل دخول"], ["up", "حساب جديد"]] as const).map(([id, l]) => (
              <button
                type="button"
                key={id}
                role="tab"
                aria-selected={mode === id}
                onClick={() => { setMode(id); setErr(""); }}
                className={`py-2 rounded-xl text-sm font-bold transition-all ${
                  mode === id ? "bg-panel text-ink shadow-sm" : "text-muted"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {mode === "up" && (
            <input
              className="field"
              placeholder="الاسم الكامل"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          )}
          <input
            className="field"
            type="email"
            dir="ltr"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
          <input
            className="field"
            type="password"
            dir="ltr"
            placeholder="كلمة المرور"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            required
          />

          {err && (
            <p role="alert" className="text-xs font-bold text-err bg-panel2 rounded-xl px-3 py-2">
              {err}
            </p>
          )}
          {info && (
            <p role="status" className="text-xs font-bold text-ok bg-panel2 rounded-xl px-3 py-2 leading-relaxed">
              {info}
            </p>
          )}

          <button className="btn btn-accent w-full py-3 text-base" disabled={busy}>
            <Icon name="check" size={18} />
            {busy ? "لحظة..." : mode === "in" ? "دخول" : "إنشاء الحساب"}
          </button>
        </form>

        <p className="text-center text-xs text-muted mt-5">
          بعد التسجيل هتدخل الفريق بكود الدعوة من القائد.
        </p>
      </div>
    </div>
  );
}
