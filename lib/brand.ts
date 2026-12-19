export const BRAND = { name: "ورشة", latin: "Warsha", defaultTeam: "مُحرّك" };
export const LINKS = {
  linkedin: "https://www.linkedin.com/in/moslim-ebrahim-0ba71b2b9/",
  facebook: "https://www.facebook.com/share/1F51FLGJFY/",
  github: "https://github.com/moslimebrahem69-ai/-",
};
export const SPECIALTIES = ["برمجة وتحكّم", "إلكترونيات ودوائر", "ميكانيكا وتصميم", "تصميم 3D", "تصميم PCB", "توثيق وتقارير", "عرض وبرزنتيشن", "اختبار وتجارب", "مشتريات وتمويل"];
export const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  todo: { label: "لم تبدأ", cls: "text-muted", dot: "var(--muted)" },
  in_progress: { label: "قيد التنفيذ", cls: "text-info", dot: "var(--info)" },
  review: { label: "للمراجعة", cls: "text-warn", dot: "var(--warn)" },
  changes: { label: "تعديلات مطلوبة", cls: "text-err", dot: "var(--err)" },
  done: { label: "مكتملة", cls: "text-ok", dot: "var(--ok)" },
};
export const STATUS_ORDER = ["todo", "in_progress", "review", "changes", "done"] as const;
export const PRIORITY: Record<string, { label: string; cls: string }> = {
  low: { label: "منخفضة", cls: "text-muted" }, normal: { label: "عادية", cls: "text-info" }, high: { label: "عالية", cls: "text-warn" }, urgent: { label: "عاجلة", cls: "text-err" },
};
