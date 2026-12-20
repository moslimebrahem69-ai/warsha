"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export default function ImageCropModal({
  file,
  title = "ضبط الصورة",
  shape = "circle",
  outputSize = 512,
  onCancel,
  onConfirm,
}: {
  file: File;
  title?: string;
  shape?: "circle" | "rounded";
  outputSize?: number;
  onCancel: () => void;
  onConfirm: (blob: Blob) => Promise<void> | void;
}) {
  const VIEW = 260;
  const [url, setUrl] = useState("");
  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const baseScale = nat.w && nat.h ? Math.max(VIEW / nat.w, VIEW / nat.h) : 1;
  const scale = baseScale * zoom;
  const drawW = nat.w * scale;
  const drawH = nat.h * scale;

  function clamp(x: number, y: number, s = scale) {
    const dw = nat.w * s;
    const dh = nat.h * s;
    const maxX = Math.max(0, (dw - VIEW) / 2);
    const maxY = Math.max(0, (dh - VIEW) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  function onPointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    const nx = drag.current.px + (e.clientX - drag.current.sx);
    const ny = drag.current.py + (e.clientY - drag.current.sy);
    setPos(clamp(nx, ny));
  }
  function onPointerUp() {
    drag.current = null;
  }

  async function save() {
    if (!imgRef.current || !nat.w) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("تعذّر تجهيز الصورة");

      const ratio = outputSize / VIEW;
      const sx = (VIEW / 2 - (drawW / 2 + pos.x)) / scale;
      const sy = (VIEW / 2 - (drawH / 2 + pos.y)) / scale;
      const sSize = VIEW / scale;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(imgRef.current, sx, sy, sSize, sSize, 0, 0, outputSize, outputSize);
      void ratio;

      const toBlob = (t: string, q: number) =>
        new Promise<Blob | null>((res) => canvas.toBlob(res, t, q));
      const webp = await toBlob("image/webp", 0.88);
      const blob = webp && webp.type === "image/webp" ? webp : await toBlob("image/jpeg", 0.9);
      if (!blob) throw new Error("تعذّر حفظ الصورة");
      await onConfirm(blob);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="card w-full max-w-sm p-5 space-y-4 sheet">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-base">{title}</h3>
          <button type="button" onClick={onCancel} aria-label="إغلاق" className="p-1.5 text-muted hover:text-ink">
            <Icon name="close" size={18} />
          </button>
        </div>

        <p className="text-xs text-muted text-center">اسحب الصورة لتحريكها واستخدم الشريط للتكبير أو التصغير</p>

        <div className="flex justify-center">
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative overflow-hidden bg-black touch-none select-none cursor-grab active:cursor-grabbing ring-2 ring-accent/70"
            style={{
              width: VIEW,
              height: VIEW,
              borderRadius: shape === "circle" ? "9999px" : "24px",
            }}
          >
            {url && (
              <img
                ref={imgRef}
                src={url}
                alt=""
                draggable={false}
                onLoad={(e) => {
                  const im = e.currentTarget;
                  setNat({ w: im.naturalWidth, h: im.naturalHeight });
                  setZoom(1);
                  setPos({ x: 0, y: 0 });
                }}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: drawW || VIEW,
                  height: drawH || VIEW,
                  maxWidth: "none",
                  transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
                  pointerEvents: "none",
                }}
              />
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-bold text-muted shrink-0">−</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.02}
            value={zoom}
            onChange={(e) => {
              const z = parseFloat(e.target.value);
              setZoom(z);
              setPos((p) => clamp(p.x, p.y, baseScale * z));
            }}
            className="flex-1 accent-[var(--accent)]"
            aria-label="تكبير الصورة"
          />
          <span className="text-xs font-bold text-muted shrink-0">+</span>
        </div>

        <div className="flex gap-2">
          <button type="button" className="btn flex-1" onClick={onCancel} disabled={busy}>
            إلغاء
          </button>
          <button type="button" className="btn btn-accent flex-1" onClick={save} disabled={busy || !nat.w}>
            {busy ? "جاري الحفظ..." : "حفظ الصورة"}
          </button>
        </div>
      </div>
    </div>
  );
}
