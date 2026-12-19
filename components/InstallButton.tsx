"use client";
import { useEffect, useState } from "react";

export default function InstallButton() {
  const [ev, setEv] = useState<any>(null);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setEv(e); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (ev) return <button className="btn btn-accent w-full" onClick={() => { ev.prompt(); setEv(null); }}>ثبّت التطبيق على جهازك</button>;
  return <p className="text-sm text-muted leading-relaxed">{ios ? "على الآيفون: افتح الموقع في Safari، اضغط زر المشاركة ثم \"إضافة إلى الشاشة الرئيسية\"." : "لتثبيته كتطبيق: من قائمة المتصفح اختار \"تثبيت التطبيق\" أو \"إضافة إلى الشاشة الرئيسية\"."}</p>;
}
