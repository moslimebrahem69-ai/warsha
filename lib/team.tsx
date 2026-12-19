"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { sb, hasEnv } from "./supabase";
import type { Announcement, Assignment, Meeting, Member, Profile, Task, Team } from "./types";

type Ctx = {
  ready: boolean; teamLoaded: boolean; session: Session | null; profile: Profile | null; team: Team | null; members: Member[]; tasks: Task[]; assignments: Assignment[];
  announcements: Announcement[]; meetings: Meeting[]; isLeader: boolean; online: Set<string>; unread: Record<string, number>;
  reload: () => Promise<void>; markRead: (key: string) => void; setActiveChannel: (k: string | null) => void; byId: (id: string) => Member | undefined; signOut: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);
export const useTeam = () => { const c = useContext(C); if (!c) throw new Error("TeamProvider missing"); return c; };

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false), [teamLoaded, setTeamLoaded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null), [team, setTeam] = useState<Team | null>(null);
  const [members, setMembers] = useState<Member[]>([]), [tasks, setTasks] = useState<Task[]>([]), [assignments, setAssignments] = useState<Assignment[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]), [meetings, setMeetings] = useState<Meeting[]>([]);
  const [online, setOnline] = useState<Set<string>>(new Set()), [unread, setUnread] = useState<Record<string, number>>({});
  const active = useRef<string | null>(null), uidRef = useRef<string | null>(null), teamRef = useRef<string | null>(null), timer = useRef<ReturnType<typeof setTimeout>>();
  const uid = session?.user.id ?? null;
  uidRef.current = uid;

  useEffect(() => {
    if (!hasEnv) { setReady(true); return; }
    sb().auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = sb().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const loadAll = useCallback(async () => {
    const me = uidRef.current; if (!me) return;
    const c = sb();
    const { data: p } = await c.from("profiles").select("*").eq("id", me).maybeSingle();
    if (p) setProfile(p as Profile);
    const { data: tm } = await c.from("team_members").select("team_id,joined_at").eq("user_id", me).maybeSingle();
    if (!tm) { setTeam(null); teamRef.current = null; setTeamLoaded(true); return; }
    const tid = tm.team_id as string; teamRef.current = tid;
    const [t, mem, tk, asg, ann, meet, rs] = await Promise.all([
      c.from("teams").select("*").eq("id", tid).single(),
      c.from("team_members").select("user_id,role,joined_at").eq("team_id", tid),
      c.from("tasks").select("*").eq("team_id", tid).order("created_at", { ascending: false }),
      c.from("task_assignments").select("*").eq("team_id", tid),
      c.from("announcements").select("*").eq("team_id", tid).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(30),
      c.from("meetings").select("*").eq("team_id", tid).order("starts_at", { ascending: true }),
      c.from("read_state").select("key,last_read").eq("team_id", tid).eq("user_id", me),
    ]);
    const ids = (mem.data ?? []).map((m: any) => m.user_id);
    const { data: profs } = await c.from("profiles").select("*").in("id", ids);
    const pm = new Map((profs ?? []).map((x: any) => [x.id, x as Profile]));
    setTeam(t.data as Team);
    setMembers((mem.data ?? []).map((m: any) => ({ ...m, profile: pm.get(m.user_id) ?? { id: m.user_id, full_name: "عضو", specialty: "", skills: [], bio: "", phone: "" } })));
    setTasks((tk.data ?? []) as Task[]); setAssignments((asg.data ?? []) as Assignment[]);
    setAnnouncements((ann.data ?? []) as Announcement[]); setMeetings((meet.data ?? []) as Meeting[]);
    const last = new Map((rs.data ?? []).map((r: any) => [r.key, r.last_read as string]));
    const { data: ms } = await c.from("messages").select("sender,to_user,created_at").eq("team_id", tid).order("created_at", { ascending: false }).limit(300);
    const un: Record<string, number> = {};
    for (const m of ms ?? []) {
      if ((m as any).sender === me) continue;
      const key = (m as any).to_user ? `dm:${(m as any).sender}` : "general";
      const base = last.get(`chat:${key}`) ?? (tm as any).joined_at;
      if ((m as any).created_at > base) un[key] = (un[key] ?? 0) + 1;
    }
    setUnread(un); setTeamLoaded(true);
  }, []);

  useEffect(() => {
    if (!uid) { setProfile(null); setTeam(null); setMembers([]); setTeamLoaded(false); return; }
    setTeamLoaded(false); loadAll();
  }, [uid, loadAll]);

  useEffect(() => {
    const tid = team?.id; if (!tid || !uid) return;
    const c = sb();
    const schedule = () => { clearTimeout(timer.current); timer.current = setTimeout(loadAll, 400); };
    const ch = c.channel(`team-${tid}`);
    for (const table of ["tasks", "task_assignments", "announcements", "meetings", "team_members"]) ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `team_id=eq.${tid}` }, schedule);
    ch.on("postgres_changes", { event: "*", schema: "public", table: "teams", filter: `id=eq.${tid}` }, schedule);
    ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, schedule);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `team_id=eq.${tid}` }, (pl: any) => {
      const m = pl.new; if (m.sender === uid) return;
      const key = m.to_user ? `dm:${m.sender}` : "general";
      if (active.current === key) return;
      setUnread((u) => ({ ...u, [key]: (u[key] ?? 0) + 1 }));
    });
    ch.subscribe();
    const pr = c.channel(`presence-${tid}`, { config: { presence: { key: uid } } });
    pr.on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(pr.presenceState()))));
    pr.subscribe(async (s) => { if (s === "SUBSCRIBED") await pr.track({ at: Date.now() }); });
    return () => { clearTimeout(timer.current); c.removeChannel(ch); c.removeChannel(pr); };
  }, [team?.id, uid, loadAll]);

  useEffect(() => {
    if (!team?.accent) return;
    const hex = team.accent, n = parseInt(hex.replace("#", ""), 16);
    const mix = (c: number) => Math.round(c + (255 - c) * 0.38);
    const light = `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, "0")).join("")}`;
    document.documentElement.style.setProperty("--team-accent", hex);
    document.documentElement.style.setProperty("--team-accent-dark", light);
  }, [team?.accent]);

  const markRead = useCallback((key: string) => {
    setUnread((u) => (u[key] ? { ...u, [key]: 0 } : u));
    const me = uidRef.current, tid = teamRef.current; if (!me || !tid) return;
    sb().from("read_state").upsert({ user_id: me, team_id: tid, key: `chat:${key}`, last_read: new Date().toISOString() }).then(() => {});
  }, []);
  const setActiveChannel = useCallback((k: string | null) => { active.current = k; }, []);
  const byId = useCallback((id: string) => members.find((m) => m.user_id === id), [members]);
  const signOut = useCallback(async () => { await sb().auth.signOut(); setTeam(null); setProfile(null); }, []);
  const isLeader = members.some((m) => m.user_id === uid && m.role === "leader");

  const value = useMemo<Ctx>(() => ({ ready, teamLoaded, session, profile, team, members, tasks, assignments, announcements, meetings, isLeader, online, unread, reload: loadAll, markRead, setActiveChannel, byId, signOut }),
    [ready, teamLoaded, session, profile, team, members, tasks, assignments, announcements, meetings, isLeader, online, unread, loadAll, markRead, setActiveChannel, byId, signOut]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
