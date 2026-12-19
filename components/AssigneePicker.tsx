"use client";
import { useTeam } from "@/lib/team";

export default function AssigneePicker({ value, onChange }: { value: string[] | "all"; onChange: (v: string[] | "all") => void }) {
  const { members } = useTeam();
  const all = value === "all", sel = all ? [] : value;
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" className="chip" aria-pressed={all} onClick={() => onChange(all ? [] : "all")}>الكل</button>
      {members.map((m) => (
        <button type="button" key={m.user_id} className="chip" aria-pressed={sel.includes(m.user_id)} disabled={all}
          onClick={() => onChange(sel.includes(m.user_id) ? sel.filter((x) => x !== m.user_id) : [...sel, m.user_id])}>
          {m.profile.full_name.split(" ")[0]}{m.profile.specialty ? <span className="opacity-70 font-normal">· {m.profile.specialty}</span> : null}
        </button>
      ))}
    </div>
  );
}
