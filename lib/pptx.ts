import { BOX_H, BOX_W, layoutBlocks, total, type PData } from "./projectutil";

const C = { ink: "22252B", muted: "6C7079", accent: "B4582B", soft: "F6E9E1", line: "E0E0DB", white: "FFFFFF" };
const GROUP: Record<string, string> = { input: "3B6EA8", process: "B4582B", output: "3E8E5A", power: "A97B25", comm: "8A5BB5" };

export async function buildPptx(title: string, field: string, d: PData, opts: { team: string; budget?: number }) {
  const PptxGenJS = (await import("pptxgenjs")).default as any;
  const p = new PptxGenJS();
  p.layout = "LAYOUT_WIDE"; p.rtlMode = true; p.title = title;
  const font = "Arial";
  const T = (s: string, o: any = {}) => ({ text: s, options: { fontFace: font, rtlMode: true, lang: "ar-EG", align: "right", color: C.ink, ...o } });
  const base = (heading: string) => {
    const s = p.addSlide(); s.background = { color: C.white };
    s.addShape("rect", { x: 0, y: 0, w: 13.33, h: 0.9, fill: { color: C.accent } });
    s.addText(heading, { x: 0.5, y: 0.12, w: 12.3, h: 0.66, fontFace: font, fontSize: 24, bold: true, color: C.white, align: "right", rtlMode: true, lang: "ar-EG" });
    s.addText(`${opts.team} · ${title}`, { x: 0.5, y: 7.05, w: 12.3, h: 0.3, fontFace: font, fontSize: 10, color: C.muted, align: "right", rtlMode: true, lang: "ar-EG" });
    return s;
  };
  const bullets = (arr: string[], size = 18) => arr.map((t) => ({ text: t, options: { bullet: true, fontFace: font, fontSize: size, color: C.ink, rtlMode: true, lang: "ar-EG", align: "right", breakLine: true, paraSpaceAfter: 6 } }));

  let s = p.addSlide(); s.background = { color: C.accent };
  s.addText(title, { x: 0.8, y: 2.2, w: 11.7, h: 1.6, fontFace: font, fontSize: 40, bold: true, color: C.white, align: "right", rtlMode: true, lang: "ar-EG", fit: "shrink" });
  s.addText([field, opts.team].filter(Boolean).join(" · "), { x: 0.8, y: 4.0, w: 11.7, h: 0.6, fontFace: font, fontSize: 20, color: "F6E9E1", align: "right", rtlMode: true, lang: "ar-EG" });

  s = base("نظرة عامة");
  s.addText(d.summary, { x: 0.6, y: 1.2, w: 12.1, h: 2.6, fontFace: font, fontSize: 18, color: C.ink, align: "right", valign: "top", rtlMode: true, lang: "ar-EG", fit: "shrink" });
  s.addShape("roundRect", { x: 0.6, y: 4.0, w: 12.1, h: 2.7, fill: { color: C.soft }, line: { color: C.line }, rectRadius: 0.1 });
  s.addText(`الجدوى: ${d.feasibility.score}/100 — ${d.feasibility.level}`, { x: 0.8, y: 4.1, w: 11.7, h: 0.5, fontFace: font, fontSize: 20, bold: true, color: C.accent, align: "right", rtlMode: true, lang: "ar-EG" });
  s.addText(d.feasibility.notes, { x: 0.8, y: 4.7, w: 11.7, h: 1.9, fontFace: font, fontSize: 15, color: C.ink, align: "right", valign: "top", rtlMode: true, lang: "ar-EG", fit: "shrink" });

  if (d.objectives.length) { s = base("الأهداف"); s.addText(bullets(d.objectives.slice(0, 8)) as any, { x: 0.6, y: 1.2, w: 12.1, h: 5.6, valign: "top" }); }

  const head = ["الإجمالي (ج)", "سعر الوحدة (ج)", "الكمية", "الغرض", "المكوّن"].map((h) => ({ text: h, options: { bold: true, fill: { color: C.accent }, color: C.white, fontFace: font, fontSize: 12, align: "right" as const, rtlMode: true } }));
  const rowsAll = d.components.map((c) => [String(Math.round(c.qty * c.unitPrice)), String(c.unitPrice), String(c.qty), c.purpose, c.name].map((t) => ({ text: t, options: { fontFace: font, fontSize: 11, color: C.ink, align: "right" as const, rtlMode: true, lang: "ar-EG" } })));
  for (let i = 0; i < Math.max(1, rowsAll.length); i += 11) {
    s = base(i === 0 ? "المكونات والتكلفة التقريبية" : "المكونات (تابع)");
    const part = rowsAll.slice(i, i + 11);
    const last = i + 11 >= rowsAll.length;
    const foot = last ? [[{ text: String(Math.round(total(d.components))), options: { bold: true, fontFace: font, fontSize: 12, align: "right" as const, fill: { color: C.soft } } }, { text: "", options: { fill: { color: C.soft } } }, { text: "", options: { fill: { color: C.soft } } }, { text: "", options: { fill: { color: C.soft } } }, { text: "الإجمالي", options: { bold: true, fontFace: font, fontSize: 12, align: "right" as const, fill: { color: C.soft }, rtlMode: true } }]] : [];
    s.addTable([head, ...part, ...foot] as any, { x: 0.5, y: 1.15, w: 12.3, colW: [1.6, 1.8, 1.0, 4.4, 3.5], border: { type: "solid", pt: 0.5, color: C.line }, rowH: 0.42 });
    if (last) s.addText(opts.budget ? `الميزانية المتاحة: ${opts.budget} ج — ${total(d.components) <= opts.budget ? "التكلفة داخل الميزانية" : "التكلفة أعلى من الميزانية"}. الأسعار تقريبية وتحتاج مراجعة من السوق.` : "الأسعار تقريبية وتحتاج مراجعة من السوق.", { x: 0.5, y: 6.6, w: 12.3, h: 0.4, fontFace: font, fontSize: 12, color: C.muted, align: "right", rtlMode: true, lang: "ar-EG" });
  }

  if (d.roadmap.length) {
    s = base("خارطة الطريق");
    const h2 = ["المخرج", "أهم المهام", "الأسابيع", "المرحلة"].map((h) => ({ text: h, options: { bold: true, fill: { color: C.accent }, color: C.white, fontFace: font, fontSize: 12, align: "right" as const, rtlMode: true } }));
    const rr = d.roadmap.slice(0, 9).map((r) => [r.deliverable, r.tasks.slice(0, 3).join(" • "), String(r.weeks), r.phase].map((t) => ({ text: t, options: { fontFace: font, fontSize: 11, color: C.ink, align: "right" as const, rtlMode: true, lang: "ar-EG" } })));
    s.addTable([h2, ...rr] as any, { x: 0.5, y: 1.15, w: 12.3, colW: [2.8, 5.8, 1.0, 2.7], border: { type: "solid", pt: 0.5, color: C.line }, autoPage: true });
  }

  if (d.blocks.nodes.length) {
    s = base("مخطط كتل النظام");
    const { boxes, width, height } = layoutBlocks(d.blocks.nodes);
    const k = Math.min(12.3 / width, 5.6 / height), ox = 0.5, oy = 1.2;
    const pos = new Map(boxes.map((b) => [b.id, b]));
    for (const e of d.blocks.edges) {
      const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) continue;
      const x1 = ox + (a.x + BOX_W / 2) * k, y1 = oy + (a.y + BOX_H / 2) * k, x2 = ox + (b.x + BOX_W / 2) * k, y2 = oy + (b.y + BOX_H / 2) * k;
      s.addShape("line", { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001, flipH: x2 < x1, flipV: y2 < y1, line: { color: C.muted, width: 1.25, endArrowType: "triangle" } });
    }
    for (const b of boxes) {
      s.addShape("roundRect", { x: ox + b.x * k, y: oy + b.y * k, w: BOX_W * k, h: BOX_H * k, fill: { color: GROUP[b.group] ?? C.accent }, line: { color: C.white }, rectRadius: 0.08 });
      s.addText(b.label, { x: ox + b.x * k, y: oy + b.y * k, w: BOX_W * k, h: BOX_H * k, fontFace: font, fontSize: 11, bold: true, color: C.white, align: "center", valign: "middle", rtlMode: true, lang: "ar-EG", fit: "shrink" });
    }
  }

  if (d.risks.length) {
    s = base("المخاطر وخطط التعامل");
    const h3 = ["خطة التعامل", "الأثر", "الخطر"].map((h) => ({ text: h, options: { bold: true, fill: { color: C.accent }, color: C.white, fontFace: font, fontSize: 12, align: "right" as const, rtlMode: true } }));
    s.addTable([h3, ...d.risks.slice(0, 8).map((r) => [r.mitigation, r.impact, r.risk].map((t) => ({ text: t, options: { fontFace: font, fontSize: 11, color: C.ink, align: "right" as const, rtlMode: true, lang: "ar-EG" } })))] as any, { x: 0.5, y: 1.15, w: 12.3, colW: [5.3, 2.5, 4.5], border: { type: "solid", pt: 0.5, color: C.line }, autoPage: true });
  }

  s = base("تقييم تقديري");
  [["الجانب التقني", d.evaluation.technical], ["الابتكار", d.evaluation.innovation], ["التكلفة", d.evaluation.cost]].forEach(([l, v], i) => {
    const y = 1.4 + i * 0.9;
    s.addText(String(l), { x: 9.9, y, w: 2.9, h: 0.5, fontFace: font, fontSize: 16, bold: true, color: C.ink, align: "right", rtlMode: true, lang: "ar-EG" });
    s.addShape("rect", { x: 1.0, y: y + 0.08, w: 8.6, h: 0.34, fill: { color: C.line } });
    s.addShape("rect", { x: 1.0, y: y + 0.08, w: (8.6 * Number(v)) / 100, h: 0.34, fill: { color: C.accent } });
    s.addText(`${v}/100`, { x: 0.1, y, w: 0.9, h: 0.5, fontFace: font, fontSize: 13, color: C.ink });
  });
  s.addText(`${d.evaluation.notes}\n\nهذه تقديرات من الذكاء الاصطناعي وليست قياسات، ولازم يراجعها المشرف.`, { x: 0.6, y: 4.3, w: 12.1, h: 2.4, fontFace: font, fontSize: 15, color: C.ink, align: "right", valign: "top", rtlMode: true, lang: "ar-EG", fit: "shrink" });

  if (d.code.code) {
    s = base(`كود مبدئي (${d.code.language})`);
    s.addText(d.code.code.split("\n").slice(0, 34).join("\n"), { x: 0.6, y: 1.2, w: 12.1, h: 5.6, fontFace: "Courier New", fontSize: 10, color: C.ink, align: "left", valign: "top", fill: { color: "F5F5F3" }, fit: "shrink" });
  }
  if (d.docChapters.length) { s = base("فصول تقرير المشروع"); s.addText(bullets(d.docChapters.slice(0, 12), 17) as any, { x: 0.6, y: 1.2, w: 12.1, h: 5.6, valign: "top" }); }
  return p;
}
