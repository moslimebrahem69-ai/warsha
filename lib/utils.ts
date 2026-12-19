export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("") || "؟";
export const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);
export const fmtSize = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${Math.round(n / 1e3)} KB` : `${n} B`);
export const fmtDate = (s: string | Date, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => new Date(s).toLocaleDateString("ar-EG", o);
export const fmtTime = (s: string | Date) => new Date(s).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
export function daysUntil(s: string) { const [y, m, d] = s.split("-").map(Number); const t = new Date(y, m - 1, d), n = new Date(); n.setHours(0, 0, 0, 0); return Math.round((+t - +n) / 86400000); }
export function download(name: string, text: string, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
export const aggStatus = (st: string[]) => (!st.length ? "todo" : st.every((s) => s === "done") ? "done" : st.includes("changes") ? "changes" : st.includes("review") ? "review" : st.some((s) => s !== "todo") ? "in_progress" : "todo");
