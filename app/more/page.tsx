"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { uploadAvatarBlob, deleteAvatar } from "@/lib/avatar";
import { getPushStatus, enablePush, disablePush } from "@/lib/push";
import { LINKS, SPECIALTIES } from "@/lib/brand";
import { toast } from "@/lib/toast";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import InstallButton from "@/components/InstallButton";
import ImageCropModal from "@/components/ImageCropModal";
import ImageLightbox from "@/components/ImageLightbox";

export default function More() {
  const { team, profile, session, reload, signOut } = useTeam();
  const uid = session!.user.id;
  const pick = useRef<HTMLInputElement>(null);

  const [f, setF] = useState({
    full_name: profile?.full_name ?? "",
    specialty: profile?.specialty ?? "",
    skills: (profile?.skills ?? []).join("، "),
    bio: profile?.bio ?? "",
    phone: profile?.phone ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [pushState, setPushState] = useState<"loading" | "unsupported" | "unconfigured" | "denied" | "enabled" | "disabled">("loading");
  const [pushBusy, setPushBusy] = useState(false);

  const [theme, setTheme] = useState<string>(() => {
    try { return JSON.parse(localStorage.getItem("warsha-theme") || '"auto"'); } catch { return "auto"; }
  });

  useEffect(() => {
    getPushStatus().then(setPushState);
  }, []);

  const pickTheme = (t: string) => {
    setTheme(t);
    try { localStorage.setItem("warsha-theme", JSON.stringify(t)); } catch {}
    window.dispatchEvent(new Event("warsha-theme"));
  };

  function onSelectFile(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("اختار ملف صورة (JPG / PNG / WebP).");
      return;
    }
    setCropFile(file);
    if (pick.current) pick.current.value = "";
  }

  async function onSaveCropped(blob: Blob) {
    setAvatarBusy(true);
    try {
      await uploadAvatarBlob(uid, blob);
      setCropFile(null);
      toast("اتحدّثت صورتك");
      await reload();
    } catch (e: any) {
      toast(e?.message || "تعذّر رفع الصورة.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function onDeleteAvatar() {
    if (!profile?.avatar_url || avatarBusy) return;
    if (!confirm("تحذف صورة البروفايل؟")) return;
    setAvatarBusy(true);
    try {
      await deleteAvatar(uid);
      toast("اتمسحت الصورة");
      await reload();
    } catch (e: any) {
      toast(e?.message || "تعذّر حذف الصورة");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function togglePush() {
    if (!team || pushBusy) return;
    setPushBusy(true);
    try {
      if (pushState === "enabled") {
        await disablePush();
        setPushState("disabled");
        toast("اتقفلت الإشعارات على الجهاز ده");
      } else {
        await enablePush(uid, team.id);
        setPushState("enabled");
        toast("اتفعّلت الإشعارات بنجاح");
      }
    } catch (e: any) {
      toast(e?.message || "تعذّر تفعيل الإشعارات");
      getPushStatus().then(setPushState);
    } finally {
      setPushBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.full_name.trim().length < 3) return toast("اكتب اسمك الكامل.");
    setBusy(true);
    const skills = f.skills
      .split(/[،,\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const { error } = await sb()
      .from("profiles")
      .update({
        full_name: f.full_name.trim(),
        specialty: f.specialty.trim(),
        skills,
        bio: f.bio.trim(),
        phone: f.phone.trim(),
      })
      .eq("id", uid);
    setBusy(false);
    if (error) return toast(error.message);
    toast("اتحفظ ملفك");
    await reload();
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <h1 className="text-2xl font-extrabold">المزيد</h1>

      <div className="grid grid-cols-2 gap-3 md:hidden">
        <Link href="/projects" className="card-subtle p-4 flex items-center gap-3 font-bold text-sm">
          <span className="w-9 h-9 rounded-xl bg-soft text-accent grid place-items-center shrink-0">
            <Icon name="projects" size={18} />
          </span>
          المشاريع
        </Link>
        <Link href="/team" className="card-subtle p-4 flex items-center gap-3 font-bold text-sm">
          <span className="w-9 h-9 rounded-xl bg-soft text-accent grid place-items-center shrink-0">
            <Icon name="team" size={18} />
          </span>
          الفريق
        </Link>
      </div>

      {/* Profile Card: Tap avatar to VIEW full screen, tap camera/button to CHANGE with Crop & Zoom */}
      <form onSubmit={save} className="card p-5 space-y-5">
        <div className="flex flex-col items-center gap-3 pb-4 border-b border-line">
          <div className="relative">
            <button
              type="button"
              onClick={() => (profile?.avatar_url ? setPreviewOpen(true) : pick.current?.click())}
              disabled={avatarBusy}
              className="relative rounded-full ring-4 ring-soft active:scale-95 transition-transform"
              aria-label={profile?.avatar_url ? "عرض صورة البروفايل" : "رفع صورة البروفايل"}
              title={profile?.avatar_url ? "اضغط لعرض الصورة" : "اضغط لاختيار صورة"}
            >
              <Avatar
                name={f.full_name || profile?.full_name || session?.user.email || "?"}
                id={uid}
                src={profile?.avatar_url}
                size={104}
              />
              {avatarBusy && (
                <span className="absolute inset-0 rounded-full bg-black/55 grid place-items-center text-white text-xs font-bold">
                  ...
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => pick.current?.click()}
              disabled={avatarBusy}
              aria-label="تغيير صورة البروفايل"
              className="absolute bottom-0 end-0 w-9 h-9 rounded-full bg-accent text-accent-fg border-2 border-panel grid place-items-center shadow-lg active:scale-95 transition-transform"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>
            <input
              ref={pick}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => onSelectFile(e.target.files?.[0])}
            />
          </div>

          <div className="text-center">
            <p className="font-extrabold text-base">{profile?.full_name || "عضو"}</p>
            <p className="text-xs text-muted">
              {profile?.avatar_url ? "اضغط على الصورة لتكبيرها · الكاميرا لتغييرها" : "اضغط على الكاميرا لرفع صورتك"}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              className="btn !py-1.5 !px-3.5 text-xs"
              disabled={avatarBusy}
              onClick={() => pick.current?.click()}
            >
              {profile?.avatar_url ? "تغيير الصورة" : "رفع صورة"}
            </button>
            {profile?.avatar_url && (
              <button
                type="button"
                className="btn btn-danger !py-1.5 !px-3.5 text-xs"
                disabled={avatarBusy}
                onClick={onDeleteAvatar}
              >
                حذف الصورة
              </button>
            )}
          </div>
        </div>

        <h2 className="font-extrabold">بيانات ملفك الشخصي</h2>
        <label className="block">
          <span className="text-xs font-bold text-muted">الاسم الكامل</span>
          <input
            className="field mt-1"
            value={f.full_name}
            onChange={(e) => setF({ ...f, full_name: e.target.value })}
            maxLength={80}
          />
        </label>
        <div>
          <span className="text-xs font-bold text-muted">تخصصك / مجالك في المشروع</span>
          <input
            className="field mt-1"
            value={f.specialty}
            onChange={(e) => setF({ ...f, specialty: e.target.value })}
            maxLength={60}
            placeholder="اكتب تخصصك أو اختار من تحت"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {SPECIALTIES.map((s) => (
              <button
                type="button"
                key={s}
                className="chip"
                aria-pressed={f.specialty === s}
                onClick={() => setF({ ...f, specialty: s })}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="text-xs font-bold text-muted">مهاراتك (افصل بفاصلة)</span>
          <input
            className="field mt-1"
            value={f.skills}
            onChange={(e) => setF({ ...f, skills: e.target.value })}
            placeholder="Arduino، SolidWorks، Python"
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold text-muted">نبذة عنك</span>
          <textarea
            className="field mt-1 min-h-20"
            value={f.bio}
            onChange={(e) => setF({ ...f, bio: e.target.value })}
            maxLength={400}
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold text-muted">رقم واتساب (اختياري، بيظهر للفريق)</span>
          <input
            className="field mt-1"
            dir="ltr"
            inputMode="tel"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
            maxLength={20}
          />
        </label>
        <button className="btn btn-accent w-full" disabled={busy}>
          {busy ? "بنحفظ..." : "حفظ التغييرات"}
        </button>
      </form>

      {/* Push Notifications Card */}
      <section className="card-subtle p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold">الإشعارات</h2>
            <p className="text-xs text-muted mt-0.5">
              {pushState === "enabled"
                ? "مفعّلة — هيوصلك إشعار فوري بالمهام والإعلانات والرسائل حتى لو التطبيق مقفول."
                : pushState === "denied"
                ? "مرفوضة من إعدادات المتصفح — اسمح بالإشعارات للموقع وجرّب تاني."
                : pushState === "unconfigured"
                ? "مستنية إضافة مفاتيح VAPID في إعدادات Vercel."
                : pushState === "unsupported"
                ? "المتصفح ده مش بيدعم إشعارات الخلفية."
                : "فعّلها علشان يوصلك إشعار بالمهام والرسائل الجديدة حتى لو قافل التطبيق."}
            </p>
          </div>
          {pushState !== "unsupported" && pushState !== "loading" && (
            <button
              type="button"
              onClick={togglePush}
              disabled={pushBusy || pushState === "unconfigured" || pushState === "denied"}
              className={`btn shrink-0 ${pushState === "enabled" ? "" : "btn-accent"}`}
            >
              {pushBusy ? "..." : pushState === "enabled" ? "إيقاف" : "تفعيل"}
            </button>
          )}
        </div>
      </section>

      <section className="card-subtle p-5">
        <h2 className="font-extrabold mb-3">المظهر</h2>
        <div className="flex gap-2">
          {[["auto", "تلقائي"], ["light", "فاتح"], ["dark", "داكن"]].map(([id, l]) => (
            <button key={id} className="chip" aria-pressed={theme === id} onClick={() => pickTheme(id)}>
              {l}
            </button>
          ))}
        </div>
      </section>

      <section className="card-subtle p-5 space-y-3">
        <h2 className="font-extrabold">تثبيت التطبيق</h2>
        <InstallButton />
      </section>

      <section className="card-subtle p-5 space-y-2.5">
        <h2 className="font-extrabold">حسابك</h2>
        <p className="text-sm text-muted" dir="ltr">
          {session?.user.email}
        </p>
        <button className="btn btn-danger" onClick={signOut}>
          <Icon name="logout" size={16} />
          تسجيل خروج
        </button>
      </section>

      <section className="card-subtle p-5">
        <h2 className="font-extrabold mb-2">الخصوصية</h2>
        <ul className="text-sm text-muted leading-loose list-disc ms-5">
          <li>المنصة خاصة بأعضاء الفريق بس، وكل البيانات والملفات محمية بصلاحيات على مستوى قاعدة البيانات.</li>
          <li>المساعد الذكي بيبعت النصوص والملفات اللي بتختارها لـ Google Gemini للمعالجة. متبعتش بيانات حساسة.</li>
          <li>القائد يقدر يشوف ويحذف المحتوى العام للفريق (المهام، الملفات، الشات العام)، والرسائل الخاصة بين عضوين مش بتظهر لغيرهم.</li>
        </ul>
      </section>

      <p className="text-center text-xs text-muted pb-4">
        تطوير: مسلم إبراهيم ·{" "}
        {Object.entries(LINKS).map(([k, v], i) => (
          <span key={k}>
            {i ? " · " : ""}
            <a href={v} target="_blank" rel="noopener noreferrer" className="underline capitalize">
              {k}
            </a>
          </span>
        ))}
      </p>

      {cropFile && (
        <ImageCropModal
          file={cropFile}
          title="ضبط صورة البروفايل"
          shape="circle"
          outputSize={512}
          onCancel={() => setCropFile(null)}
          onConfirm={onSaveCropped}
        />
      )}

      {previewOpen && profile?.avatar_url && (
        <ImageLightbox
          src={profile.avatar_url}
          alt={profile.full_name || "صورة البروفايل"}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
