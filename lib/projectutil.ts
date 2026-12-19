export type Comp = { name: string; qty: number; unitPrice: number; purpose: string };
export type PData = {
  summary: string; feasibility: { score: number; level: string; notes: string }; objectives: string[]; components: Comp[];
  roadmap: { phase: string; weeks: number; tasks: string[]; deliverable: string }[]; risks: { risk: string; impact: string; mitigation: string }[];
  blocks: { nodes: { id: string; label: string; group: string }[]; edges: { from: string; to: string; label: string }[] };
  evaluation: { technical: number; innovation: number; cost: number; notes: string }; code: { language: string; code: string; notes: string }; docChapters: string[];
};

export const total = (c: Comp[]) => c.reduce((n, x) => n + x.qty * x.unitPrice, 0);
export const egp = (n: number) => `${Math.round(n).toLocaleString("en-US")} ج`;

export function projectMd(title: string, field: string, d: PData, budget?: number) {
  const L = [`# ${title}`, field ? `**المجال:** ${field}` : "", "", "## ملخص", d.summary, "", `## الجدوى: ${d.feasibility.score}/100 (${d.feasibility.level})`, d.feasibility.notes, "", "## الأهداف", ...d.objectives.map((o) => `- ${o}`)];
  L.push("", "## المكونات والتكلفة (أسعار تقريبية بالجنيه، لازم تتراجع من السوق)", "| المكوّن | الكمية | سعر الوحدة | الإجمالي |", "|---|---|---|---|", ...d.components.map((c) => `| ${c.name} | ${c.qty} | ${c.unitPrice} | ${c.qty * c.unitPrice} |`), `| **الإجمالي** | | | **${total(d.components)}** |`);
  if (budget) L.push("", `الميزانية المتاحة: ${budget} ج — ${total(d.components) <= budget ? "التكلفة داخل الميزانية" : "التكلفة أعلى من الميزانية"}.`);
  L.push("", "## خارطة الطريق", ...d.roadmap.flatMap((r, i) => [`### ${i + 1}. ${r.phase} (${r.weeks} أسبوع)`, ...r.tasks.map((t) => `- ${t}`), r.deliverable ? `**المخرج:** ${r.deliverable}` : "", ""]));
  L.push("## المخاطر", ...d.risks.map((r) => `- **${r.risk}** — الأثر: ${r.impact}. الحل: ${r.mitigation}`));
  L.push("", "## التقييم (تقديري)", `- تقني: ${d.evaluation.technical}/100`, `- ابتكار: ${d.evaluation.innovation}/100`, `- تكلفة: ${d.evaluation.cost}/100`, d.evaluation.notes);
  if (d.code.code) L.push("", `## كود مبدئي (${d.code.language})`, "```", d.code.code, "```", d.code.notes);
  if (d.docChapters.length) L.push("", "## فصول التقرير", ...d.docChapters.map((c, i) => `${i + 1}. ${c}`));
  L.push("", "_خطة مولّدة بالذكاء الاصطناعي عبر ورشة. الأسعار والتقييمات تقديرية ولازم يراجعها المشرف._");
  return L.filter((x) => x !== undefined).join("\n");
}

export type Box = { id: string; label: string; group: string; x: number; y: number };
export const BOX_W = 170, BOX_H = 50;
export function layoutBlocks(nodes: PData["blocks"]["nodes"]) {
  const col = (g: string) => (g === "input" ? 0 : g === "output" ? 2 : 1);
  const order: Record<string, number> = { comm: 0, process: 1, power: 2, input: 0, output: 0 };
  const cols: PData["blocks"]["nodes"][] = [[], [], []];
  nodes.forEach((n) => cols[col(n.group)].push(n));
  cols[1].sort((a, b) => (order[a.group] ?? 1) - (order[b.group] ?? 1));
  const boxes: Box[] = [];
  cols.forEach((c, ci) => c.forEach((n, ri) => boxes.push({ ...n, x: 20 + ci * 250, y: 20 + ri * (BOX_H + 34) })));
  const rows = Math.max(1, ...cols.map((c) => c.length));
  return { boxes, width: 20 * 2 + 2 * 250 + BOX_W, height: 20 * 2 + rows * (BOX_H + 34) - 34 };
}
