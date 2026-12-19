"use client";
import { useEffect, useState } from "react";
import { signedUrl } from "@/lib/files";
import { toast } from "@/lib/toast";
import { fmtSize } from "@/lib/utils";
import Icon from "./Icon";

export const isImage = (mime?: string | null, name?: string | null) => !!mime?.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(name ?? "");

export function FileLink({ path, name, size, onDelete }: { path: string; name: string; size?: number; onDelete?: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <span className="inline-flex items-center gap-1 max-w-full">
      <button type="button" className="btn !py-1.5 !px-2.5 text-xs max-w-[16rem]" disabled={busy}
        onClick={async () => { setBusy(true); try { window.open(await signedUrl(path), "_blank", "noopener"); } catch (e: any) { toast(e?.message || "تعذّر فتح الملف"); } finally { setBusy(false); } }}>
        <Icon name="file" size={14} /><span className="truncate" dir="auto">{name}</span>{size ? <span className="text-muted font-normal">{fmtSize(size)}</span> : null}
      </button>
      {onDelete && <button type="button" onClick={onDelete} aria-label="حذف الملف" className="p-1 text-muted hover:text-err"><Icon name="trash" size={14} /></button>}
    </span>
  );
}

export function ImageThumb({ path, name }: { path: string; name: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => { let on = true; signedUrl(path).then((u) => on && setUrl(u)).catch(() => {}); return () => { on = false; }; }, [path]);
  if (!url) return <div className="w-40 h-28 rounded-xl bg-panel2 shimmer" />;
  return <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={name} className="max-h-56 max-w-full rounded-xl border border-line object-cover" loading="lazy" /></a>;
}
