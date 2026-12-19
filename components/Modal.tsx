"use client";
import Icon from "./Icon";

export default function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[80] bg-black/45 flex items-end md:items-center justify-center" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`sheet bg-bg border border-line w-full ${wide ? "md:max-w-3xl" : "md:max-w-lg"} rounded-t-3xl md:rounded-3xl max-h-[92dvh] flex flex-col`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center p-4 border-b border-line"><h2 className="font-extrabold me-auto">{title}</h2><button onClick={onClose} aria-label="إغلاق" className="p-1.5"><Icon name="close" /></button></div>
        <div className="overflow-auto thin p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}
