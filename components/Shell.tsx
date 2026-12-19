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
  return <TeamProvider><Gate>{children}</Gate><Toaster /></TeamProvider>;
}

function useTheme() {
  useEffect(() => {
    const apply = () => {
      let pref = "auto"; try { pref = JSON.parse(localStorage.getItem("warsha-theme") || '"auto"'); } catch {}
      const dark = pref === "dark" || (pref !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply); window.addEventListener("warsha-theme", apply);
    return () => { mq.removeEventListener("change", apply); window.removeEventListener("warsha-theme", apply); };
  }, []);
}

const Splash = () => <div className="min-h-dvh grid place-items-center text-accent"><Icon name="projects" size={44} /></div>;

function Gate({ children }: { children: React.ReactNode }) {
  const t = useTeam();
  useTheme();
  useEffect(() => { if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  if (!hasEnv) return <SetupScreen />;
  if (!t.ready || (t.session && !t.teamLoaded)) return <Splash />;
  if (!t.session) return <AuthScreen />;
  if (!t.team) return <Onboarding />;
  return <Frame>{children}</Frame>;
}

const NAV = [
  { href: "/", label: "الرئيسية", icon: "home", mobile: true }, { href: "/tasks", label: "المهام", icon: "tasks", mobile: true },
  { href: "/chat", label: "الشات", icon: "chat", mobile: true }, { href: "/files", label: "الملفات", icon: "files", mobile: true },
  { href: "/projects", label: "المشاريع", icon: "projects", mobile: false }, { href: "/team", label: "الفريق", icon: "team", mobile: false },
  { href: "/more", label: "المزيد", icon: "more", mobile: true },
];

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { team, profile, session, unread, signOut } = useTeam();
  const [ai, setAi] = useState(false);
  const chatUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  const badge = (h: string) => (h === "/chat" && chatUnread ? chatUnread : 0);
  const name = profile?.full_name || session?.user.email || "";
  const mobileActive = NAV.some((n) => n.mobile && active(n.href));

  return (
    <div className="min-h-dvh md:flex">
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col gap-1 p-4 border-e border-line bg-panel sticky top-0 h-dvh print:hidden">
        <div className="flex items-center gap-3 px-2 pb-4 mb-2 border-b border-line">
          <img src="/icons/icon-192.png" alt="" className="w-10 h-10 rounded-xl" />
          <div className="min-w-0"><p className="font-extrabold leading-tight truncate">{team!.name}</p><p className="text-xs text-muted truncate">{team!.tagline || BRAND.name}</p></div>
        </div>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold transition-colors ${active(n.href) ? "bg-soft text-accent" : "text-muted hover:bg-panel2"}`}>
            <Icon name={n.icon} />{n.label}{!!badge(n.href) && <span className="ms-auto text-xs rounded-full bg-accent text-accent-fg px-2 py-0.5">{badge(n.href)}</span>}
          </Link>
        ))}
        <button onClick={() => setAi(true)} className="btn btn-accent mt-3"><Icon name="sparkle" size={18} />المساعد الذكي</button>
        <div className="mt-auto flex items-center gap-2 p-2 rounded-xl hover:bg-panel2">
          <Avatar name={name} id={session?.user.id} size={34} />
          <Link href="/more" className="min-w-0 flex-1"><p className="text-sm font-bold truncate">{name}</p><p className="text-[11px] text-muted truncate">{profile?.specialty || "حدّد تخصصك"}</p></Link>
          <button onClick={signOut} aria-label="تسجيل خروج" className="p-1.5 text-muted hover:text-err"><Icon name="logout" size={18} /></button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 w-full max-w-6xl mx-auto px-4 md:px-8 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-12">{children}</main>

      <button onClick={() => setAi(true)} aria-label="المساعد الذكي" className="md:hidden fixed z-40 start-4 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] w-12 h-12 rounded-full bg-accent text-accent-fg grid place-items-center shadow-lg print:hidden"><Icon name="sparkle" size={22} /></button>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-panel border-t border-line grid grid-cols-5 pb-[env(safe-area-inset-bottom)] print:hidden" aria-label="التنقل">
        {NAV.filter((n) => n.mobile).map((n) => {
          const on = n.href === "/more" ? !mobileActive || active("/more") : active(n.href);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-bold ${on ? "text-accent" : "text-muted"}`}>
              <Icon name={n.icon} size={22} />{n.label}
              {!!badge(n.href) && <span className="absolute top-1.5 start-[55%] text-[10px] rounded-full bg-accent text-accent-fg px-1.5 leading-4">{badge(n.href)}</span>}
            </Link>
          );
        })}
      </nav>
      {ai && <AiDrawer onClose={() => setAi(false)} />}
    </div>
  );
}
