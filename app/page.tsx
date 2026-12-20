"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase";
import { useTeam } from "@/lib/team";
import { STATUS } from "@/lib/brand";
import { daysUntil, fmtDate, fmtTime } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { sendPushNotification } from "@/lib/push";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import Modal from "@/components/Modal";
import TaskForm from "@/components/TaskForm";

export default function Dashboard() {
  const { team, profile, session, members, tasks, assignments, announcements, meetings, isLeader, online, reload } = useTeam();
  const uid = session!.user.id;
  const [modal, setModal] = useState<null | "task" | "ann" | "meet">(null);

  const mine = useMemo(
    () =>
      assignments
        .filter((a) => a.user_id === uid && a.status !== "done")
        .map((a) => ({ a, t: tasks.find((t) => t.id === a.task_id)! }))
        .filter((x) => x.t)
        .sort((x, y) => (x.t.due_date ?? "9999").localeCompare(y.t.due_date ?? "9999")),
    [assignments, tasks, uid]
  );
  const overdue = mine.filter((x) => x.t.due_date && daysUntil(x.t.due_date) < 0).length;
  const done = assignments.filter((a) => a.status === "done").length;
  const pct = assignments.length ? Math.round((done / assignments.length) * 100) : 0;
  const upcoming = meetings.filter((m) => new Date(m.starts_at).getTime() > Date.now() - 3600_000).slice(0, 3);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء النور";
  const firstName = profile?.full_name?.split(" ")[0] || "";

  return (
    <div className="space-y-5">
      {/* Greeting Header — stacked cleanly on mobile so buttons never overlap text */}
      <header className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl md:text-3xl font-extrabold leading-tight truncate">
              {greet}
              {firstName ? `، ${firstName}` : ""}
            </h1>
            <p className="text-xs md:text-sm text-muted mt-0.5 truncate">
              {team!.name}
              {team!.tagline ? ` · ${team!.tagline}` : ""}
            </p>
          </div>
          <Link href="/more" className="hidden md:block shrink-0">
            <Avatar name={profile?.full_name || ""} id={uid} src={profile?.avatar_url} size={46} online={online.has(uid)} />
          </Link>
        </div>

        {/* Leader Quick Actions Strip */}
        {isLeader && (
          <div className="grid grid-cols-3 gap-2">
            <button className="btn btn-accent !px-3 !py-2.5 text-xs md:text-sm" onClick={() => setModal("task")}>
              <Icon name="plus" size={16} />
              مهمة
            </button>
            <button className="btn !px-3 !py-2.5 text-xs md:text-sm" onClick={() => setModal("ann")}>
              <Icon name="megaphone" size={16} />
              إعلان
            </button>
            <button className="btn !px-3 !py-2.5 text-xs md:text-sm" onClick={() => setModal("meet")}>
              <Icon name="calendar" size={16} />
              اجتماع
            </button>
          </div>
        )}
      </header>

      {/* Complete profile banner */}
      {!profile?.specialty && (
        <Link
          href="/more"
          className="flex items-center gap-3 card-subtle p-3.5 border-accent bg-soft text-xs md:text-sm font-bold hover:brightness-105 transition"
        >
          <span className="w-8 h-8 rounded-full bg-accent text-accent-fg grid place-items-center shrink-0">
            <Icon name="team" size={16} />
          </span>
          <span className="flex-1 min-w-0 leading-snug">
            كمّل تخصصك وصورتك الشخصية علشان الفريق يتعرّف عليك أسرع
          </span>
          <span className="text-accent shrink-0">←</span>
        </Link>
      )}

      {/* Hero Progress Card + Compact Stats */}
      <section className="card p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-muted">تقدّم الفريق الكلّي</p>
            <p className="text-3xl font-extrabold text-accent mt-0.5 tabular-nums">{pct}%</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="bg-panel2 rounded-2xl px-3.5 py-2 text-center min-w-[68px]">
              <p className="text-lg font-extrabold leading-tight tabular-nums">{mine.length}</p>
              <p className="text-[10px] font-bold text-muted">مهامي</p>
            </div>
            <div className="bg-panel2 rounded-2xl px-3.5 py-2 text-center min-w-[68px]">
              <p className={`text-lg font-extrabold leading-tight tabular-nums ${overdue ? "text-err" : ""}`}>
                {overdue}
              </p>
              <p className="text-[10px] font-bold text-muted">متأخرة</p>
            </div>
          </div>
        </div>
        <div className="h-2 rounded-full bg-panel2 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, background: "var(--accent)" }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted font-bold">
          <span>{done} مهمة مكتملة</span>
          <span>من أصل {assignments.length}</span>
        </div>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid md:grid-cols-2 gap-5">
        <section className="space-y-2.5">
          <div className="flex items-center">
            <h2 className="font-extrabold text-base me-auto">مهامي المفتوحة</h2>
            <Link href="/tasks" className="text-xs text-accent font-bold">
              عرض الكل ←
            </Link>
          </div>
          {mine.length === 0 ? (
            <div className="card-subtle p-5 text-center text-muted text-sm">
              مفيش مهام مفتوحة عليك حالياً 👌
            </div>
          ) : (
            <ul className="space-y-2">
              {mine.slice(0, 6).map(({ a, t }) => {
                const d = t.due_date ? daysUntil(t.due_date) : null;
                return (
                  <li key={t.id}>
                    <Link
                      href={`/tasks/${t.id}`}
                      className="card-subtle p-3.5 flex items-center gap-3 hover:bg-panel2 transition-colors"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: STATUS[a.status].dot }}
                      />
                      <span className="flex-1 truncate font-bold text-sm" dir="auto">
                        {t.title}
                      </span>
                      {d !== null && (
                        <span
                          className={`text-[11px] font-bold shrink-0 ${
                            d < 0 ? "text-err" : d <= 1 ? "text-warn" : "text-muted"
                          }`}
                        >
                          {d < 0 ? `متأخرة ${-d}ي` : d === 0 ? "النهارده" : d === 1 ? "بكرة" : fmtDate(t.due_date!)}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="space-y-2.5">
          <h2 className="font-extrabold text-base">الاجتماعات القادمة</h2>
          {upcoming.length === 0 ? (
            <div className="card-subtle p-5 text-center text-muted text-sm">
              مفيش اجتماعات مجدولة حالياً.
            </div>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((m) => (
                <li key={m.id} className="card-subtle p-3.5 flex items-center gap-3">
                  <span className="grid place-items-center w-11 h-11 rounded-2xl bg-soft text-accent shrink-0 text-center leading-tight">
                    <span>
                      <b className="block text-base">{new Date(m.starts_at).getDate()}</b>
                      <span className="text-[10px]">{fmtDate(m.starts_at, { month: "short" })}</span>
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate" dir="auto">
                      {m.title}
                    </p>
                    <p className="text-xs text-muted">{fmtTime(m.starts_at)}</p>
                  </div>
                  {m.link && (
                    <a
                      href={m.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn !py-1.5 !px-3 text-xs"
                    >
                      <Icon name="link" size={14} />
                      انضم
                    </a>
                  )}
                  {isLeader && (
                    <button
                      aria-label="حذف"
                      className="p-1.5 text-muted hover:text-err"
                      onClick={async () => {
                        if (confirm("تحذف الاجتماع؟")) {
                          await sb().from("meetings").delete().eq("id", m.id);
                          reload();
                        }
                      }}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Announcements */}
      <section className="space-y-2.5">
        <h2 className="font-extrabold text-base">الإعلانات</h2>
        {announcements.length === 0 ? (
          <div className="card-subtle p-5 text-center text-muted text-sm">مفيش إعلانات جديدة.</div>
        ) : (
          <ul className="space-y-2">
            {announcements.map((a) => (
              <li key={a.id} className={`card-subtle p-4 ${a.pinned ? "border-accent bg-soft/40" : ""}`}>
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-sm flex items-center gap-1.5" dir="auto">
                      {a.pinned && (
                        <span className="text-accent">
                          <Icon name="pin" size={14} />
                        </span>
                      )}
                      {a.title}
                    </p>
                    <p className="text-[11px] text-muted mt-0.5">{fmtDate(a.created_at)}</p>
                  </div>
                  {isLeader && (
                    <div className="flex gap-1">
                      <button
                        aria-label="تثبيت"
                        className={`p-1.5 rounded-lg ${a.pinned ? "text-accent bg-soft" : "text-muted hover:bg-panel2"}`}
                        onClick={async () => {
                          await sb().from("announcements").update({ pinned: !a.pinned }).eq("id", a.id);
                          reload();
                        }}
                      >
                        <Icon name="pin" size={15} />
                      </button>
                      <button
                        aria-label="حذف"
                        className="p-1.5 rounded-lg text-muted hover:text-err hover:bg-panel2"
                        onClick={async () => {
                          if (confirm("تحذف الإعلان؟")) {
                            await sb().from("announcements").delete().eq("id", a.id);
                            reload();
                          }
                        }}
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  )}
                </div>
                {a.body && (
                  <p className="text-sm mt-2 leading-relaxed whitespace-pre-wrap text-muted" dir="auto">
                    {a.body}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Team Members */}
      <section className="space-y-2.5">
        <div className="flex items-center">
          <h2 className="font-extrabold text-base me-auto">الفريق ({members.length})</h2>
          <Link href="/team" className="text-xs text-accent font-bold">
            إدارة الفريق ←
          </Link>
        </div>
        <ul className="grid sm:grid-cols-2 gap-2.5">
          {members.map((m) => {
            const a = assignments.filter((x) => x.user_id === m.user_id);
            const d = a.filter((x) => x.status === "done").length;
            return (
              <li key={m.user_id} className="card-subtle p-3.5 flex items-center gap-3">
                <Avatar
                  name={m.profile.full_name}
                  id={m.user_id}
                  src={m.profile.avatar_url}
                  size={42}
                  online={online.has(m.user_id)}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm truncate flex items-center gap-1.5">
                    {m.profile.full_name}
                    {m.role === "leader" && (
                      <span className="chip !text-[10px] !py-0 !px-2 text-accent">قائد</span>
                    )}
                  </p>
                  <p className="text-xs text-muted truncate">
                    {m.profile.specialty || "لم يحدّد تخصصه"}
                  </p>
                  <div className="h-1.5 rounded-full bg-panel2 mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full transition-all"
                      style={{ width: `${a.length ? (d / a.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                <span className="text-xs font-bold text-muted shrink-0 tabular-nums">
                  {d}/{a.length}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {modal === "task" && <TaskForm onClose={() => setModal(null)} />}
      {modal === "ann" && <AnnForm onClose={() => setModal(null)} />}
      {modal === "meet" && <MeetForm onClose={() => setModal(null)} />}
    </div>
  );
}

function AnnForm({ onClose }: { onClose: () => void }) {
  const { team, session, reload } = useTeam();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pin, setPin] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="إعلان جديد" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim()) return;
          setBusy(true);
          const { error } = await sb().from("announcements").insert({
            team_id: team!.id,
            title: title.trim(),
            body: body.trim(),
            pinned: pin,
            created_by: session!.user.id,
          });
          setBusy(false);
          if (error) return toast(error.message);
          toast("اتنشر الإعلان");
          sendPushNotification({ teamId: team!.id, title: `إعلان جديد: ${title.trim()}`, body: body.trim() || "افتح التطبيق للتفاصيل", url: "/", tag: "announcement" });
          await reload();
          onClose();
        }}
      >
        <input
          className="field font-bold"
          placeholder="العنوان"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          autoFocus
        />
        <textarea
          className="field min-h-28"
          placeholder="التفاصيل (اختياري)"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={3000}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={pin}
            onChange={(e) => setPin(e.target.checked)}
            className="accent-[var(--accent)]"
          />
          تثبيت في أول القايمة
        </label>
        <button className="btn btn-accent w-full" disabled={busy}>
          نشر
        </button>
      </form>
    </Modal>
  );
}

function MeetForm({ onClose }: { onClose: () => void }) {
  const { team, session, reload } = useTeam();
  const [title, setTitle] = useState("اجتماع الفريق");
  const [when, setWhen] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="اجتماع جديد" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim() || !when) return;
          setBusy(true);
          const { error } = await sb().from("meetings").insert({
            team_id: team!.id,
            title: title.trim(),
            starts_at: new Date(when).toISOString(),
            link: link.trim(),
            created_by: session!.user.id,
          });
          setBusy(false);
          if (error) return toast(error.message);
          toast("اتجدول الاجتماع");
          sendPushNotification({ teamId: team!.id, title: `اجتماع جديد: ${title.trim()}`, body: fmtTime(when), url: "/", tag: "meeting" });
          await reload();
          onClose();
        }}
      >
        <input
          className="field font-bold"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
        />
        <input
          type="datetime-local"
          className="field"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          required
        />
        <input
          type="url"
          className="field"
          dir="ltr"
          placeholder="رابط الاجتماع (اختياري)"
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
        <button className="btn btn-accent w-full" disabled={busy}>
          حفظ الاجتماع
        </button>
      </form>
    </Modal>
  );
}
