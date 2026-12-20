"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TeamProvider, useTeam } from "@/lib/team";
import { hasEnv } from "@/lib/supabase";
import { BRAND } from "@/lib/brand";
import Toaster from "./Toaster";
import Icon from "./Icon";
import Avatar from "./Avatar";
import AuthScreen from "./AuthScreen";
import Onboarding from "./Onboarding";
import SetupScreen from "./SetupScreen";
import AiDrawer from "./AiDrawer";

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <TeamProvider>
      <Gate>{children}</Gate>
      <Toaster />
    </TeamProvider>
  );
}

function useTheme() {
  useEffect(() => {
    const apply = () => {
      let pref = "auto";
      try { pref = JSON.parse(localStorage.getItem("warsha-theme") || '"auto"'); } catch {}
      const dark = pref === "dark" || (pref !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    window.addEventListener("warsha-theme", apply);
    return () => {
      mq.removeEventListener("change", apply);
      window.removeEventListener("warsha-theme", apply);
    };
  }, []);
}

const Splash = () => (
  <div className="min-h-dvh grid place-items-center bg-bg relative overflow-hidden">
    <div
      className="pointer-events-none absolute w-72 h-72 rounded-full opacity-20 blur-3xl"
      style={{ background: "var(--accent)" }}
    />
    <div className="relative flex flex-col items-center gap-4">
      <img
        src="/icons/icon-192.png"
        alt={BRAND.name}
        className="w-20 h-20 rounded-3xl shadow-2xl pulse-soft"
      />
      <div className="text-center">
        <p className="text-xl font-extrabold tracking-tight">{BRAND.name}</p>
        <p className="text-xs text-muted mt-0.5">جاري التحميل...</p>
      </div>
    </div>
  </div>
);

function Gate({ children }: { children: React.ReactNode }) {
  const t = useTeam();
  useTheme();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  if (!hasEnv) return <SetupScreen />;
  if (!t.ready || (t.session && !t.teamLoaded)) return <Splash />;
  if (!t.session) return <AuthScreen />;
  if (!t.team) return <Onboarding />;
  return <Frame>{children}</Frame>;
}

const NAV = [
  { href: "/", label: "الرئيسية", icon: "home", mobile: true },
  { href: "/tasks", label: "المهام", icon: "tasks", mobile: true },
  { href: "/chat", label: "الشات", icon: "chat", mobile: true },
  { href: "/files", label: "الملفات", icon: "files", mobile: true },
  { href: "/projects", label: "المشاريع", icon: "projects", mobile: false },
  { href: "/team", label: "الفريق", icon: "team", mobile: false },
  { href: "/more", label: "المزيد", icon: "more", mobile: true },
];

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { team, profile, session, unread, online, signOut } = useTeam();
  const [ai, setAi] = useState(false);
  const chatUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  const badge = (h: string) => (h === "/chat" && chatUnread ? chatUnread : 0);
  const name = profile?.full_name || session?.user.email || "";
  const mobileActive = NAV.some((n) => n.mobile && active(n.href));
  const uid = session?.user.id;

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col gap-1 p-4 border-e border-line bg-panel sticky top-0 h-dvh print:hidden">
        <div className="flex items-center gap-3 px-2 pb-4 mb-2 border-b border-line">
          <img src={team!.logo_url || "/icons/icon-192.png"} alt="" className="w-10 h-10 rounded-xl shadow-sm object-cover" />
          <div className="min-w-0">
            <p className="font-extrabold leading-tight truncate">{team!.name}</p>
            <p className="text-xs text-muted truncate">{team!.tagline || BRAND.name}</p>
          </div>
        </div>
        {NAV.map((n) => {
          const on = active(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-colors ${
                on ? "bg-soft text-accent" : "text-muted hover:bg-panel2 hover:text-ink"
              }`}
            >
              <Icon name={n.icon} />
              {n.label}
              {!!badge(n.href) && (
                <span className="ms-auto text-[11px] font-extrabold rounded-full bg-accent text-accent-fg px-2 py-0.5 leading-4">
                  {badge(n.href)}
                </span>
              )}
            </Link>
          );
        })}
        <button onClick={() => setAi(true)} className="btn btn-accent mt-3">
          <Icon name="sparkle" size={18} />
          المساعد الذكي
        </button>
        <div className="mt-auto flex items-center gap-2.5 p-2 rounded-2xl hover:bg-panel2 transition-colors">
          <Link href="/more" className="flex items-center gap-2.5 min-w-0 flex-1">
            <Avatar
              name={name}
              id={uid}
              src={profile?.avatar_url}
              size={38}
              online={uid ? online.has(uid) : undefined}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">{name}</p>
              <p className="text-[11px] text-muted truncate">{profile?.specialty || "حدّد تخصصك"}</p>
            </div>
          </Link>
          <button
            onClick={signOut}
            aria-label="تسجيل خروج"
            className="p-2 rounded-xl text-muted hover:text-err hover:bg-panel transition-colors"
          >
            <Icon name="logout" size={17} />
          </button>
        </div>
      </aside>

      {/* Mobile Top App Bar (replaces overlapping floating AI button) */}
      <div className="md:hidden sticky top-0 z-40 glass border-b border-line pt-[env(safe-area-inset-top)] print:hidden">
        <div className="h-14 px-4 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 min-w-0 flex-1">
            <img src={team!.logo_url || "/icons/icon-192.png"} alt="" className="w-8 h-8 rounded-xl shrink-0 object-cover" />
            <div className="min-w-0">
              <p className="font-extrabold text-sm leading-tight truncate">{team!.name}</p>
              <p className="text-[10px] text-muted leading-tight truncate">
                {online.size} متصل الآن{team!.tagline ? ` · ${team!.tagline}` : ""}
              </p>
            </div>
          </Link>
          <button
            onClick={() => setAi(true)}
            aria-label="المساعد الذكي"
            className="w-9 h-9 rounded-full bg-soft text-accent grid place-items-center shrink-0 active:scale-95 transition-transform"
          >
            <Icon name="sparkle" size={18} />
          </button>
          <Link href="/more" aria-label="ملفك الشخصي" className="shrink-0 active:scale-95 transition-transform">
            <Avatar name={name} id={uid} src={profile?.avatar_url} size={34} />
          </Link>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 min-w-0 w-full max-w-6xl mx-auto px-4 md:px-8 pt-4 md:pt-7 pb-[calc(5.8rem+env(safe-area-inset-bottom))] md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-50 glass border-t border-line grid grid-cols-5 pb-[env(safe-area-inset-bottom)] print:hidden"
        aria-label="التنقل"
      >
        {NAV.filter((n) => n.mobile).map((n) => {
          const on = n.href === "/more" ? !mobileActive || active("/more") : active(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold transition-colors ${
                on ? "text-accent" : "text-muted"
              }`}
            >
              <span
                className={`grid place-items-center w-12 h-7 rounded-full transition-colors ${
                  on ? "bg-soft" : ""
                }`}
              >
                <Icon name={n.icon} size={20} />
              </span>
              <span>{n.label}</span>
              {!!badge(n.href) && (
                <span className="absolute top-1.5 start-[56%] text-[10px] font-extrabold rounded-full bg-accent text-accent-fg px-1.5 leading-4 min-w-4 text-center">
                  {badge(n.href)}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {ai && <AiDrawer onClose={() => setAi(false)} />}
    </div>
  );
}
