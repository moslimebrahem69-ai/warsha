import { initials } from "@/lib/utils";

const COLORS = ["#B4582B", "#3B6EA8", "#3E8E5A", "#8A5BB5", "#A97B25", "#2F8590", "#B04A66", "#5B6B7B"];
export default function Avatar({ name, id, size = 36, online }: { name: string; id?: string; size?: number; online?: boolean }) {
  let h = 0; for (const c of (id ?? name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className="relative inline-grid place-items-center rounded-full text-white font-extrabold shrink-0" style={{ width: size, height: size, background: COLORS[h % COLORS.length], fontSize: size * 0.38 }} title={name}>
      {initials(name)}
      {online !== undefined && <span className="absolute -bottom-0.5 -end-0.5 w-3 h-3 rounded-full border-2 border-panel" style={{ background: online ? "var(--ok)" : "var(--line)" }} />}
    </span>
  );
}
