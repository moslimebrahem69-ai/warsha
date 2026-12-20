"use client";
import { useEffect } from "react";
import Icon from "./Icon";

export default function ImageLightbox({
  src,
  alt = "صورة",
  onClose,
}: {
  src: string;
  alt?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[110] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 pop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      <div className="absolute top-0 inset-x-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="text-white font-bold text-sm truncate pe-4">{alt}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white grid place-items-center shrink-0"
        >
          <Icon name="close" size={20} />
        </button>
      </div>
      <img
        src={src}
        alt={alt}
        onClick={(e) => e.stopPropagation()}
        className="max-w-full max-h-[82dvh] rounded-2xl object-contain shadow-2xl select-none"
      />
    </div>
  );
}
