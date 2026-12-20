"use client";
import { useEffect, useState } from "react";
import { initials } from "@/lib/utils";

const COLORS = ["#B4582B", "#3B6EA8", "#3E8E5A", "#8A5BB5", "#A97B25", "#2F8590", "#B04A66", "#5B6B7B"];

export default function Avatar({
  name,
  id,
  src,
  size = 36,
  online,
  className = "",
}: {
  name: string;
  id?: string;
  src?: string | null;
  size?: number;
  online?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);

  let h = 0;
  for (const c of id ?? name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const showImg = !!src && !failed;
  const dotSize = Math.max(9, Math.round(size * 0.28));

  return (
    <span
      className={`relative inline-grid place-items-center rounded-full text-white font-extrabold shrink-0 select-none ${className}`}
      style={{
        width: size,
        height: size,
        background: showImg ? "var(--panel2)" : COLORS[h % COLORS.length],
        fontSize: Math.max(10, size * 0.37),
      }}
      title={name}
    >
      {showImg ? (
        <img
          src={src!}
          alt={name}
          onError={() => setFailed(true)}
          className="w-full h-full rounded-full object-cover"
          loading="lazy"
        />
      ) : (
        initials(name)
      )}
      {online !== undefined && (
        <span
          className="absolute -bottom-0.5 -end-0.5 rounded-full border-2 border-panel"
          style={{
            width: dotSize,
            height: dotSize,
            background: online ? "var(--ok)" : "var(--muted)",
            opacity: online ? 1 : 0.45,
          }}
        />
      )}
    </span>
  );
}
