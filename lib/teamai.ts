export type AiAction = "assistant" | "breakdown" | "extract" | "summarize_chat" | "project_plan" | "transcribe";
export type AiCtx = { teamName: string; members: { id: string; name: string; specialty: string }[]; openTasks: { title: string; assignees: string; status: string }[] };

const SYSTEM = `أنت مساعد ذكي داخل منصة «ورشة» لفريق طلاب هندسة (ميكاترونيكس) يعملون على مشروع تخرج.
القواعد:
- اكتب بالعربية المبسطة (يفضّل الأسلوب المباشر)، واترك المصطلحات التقنية والأكواد بالإنجليزية.
- كن عملياً ومحدداً. لا تختلق أرقاماً أو روابط أو مراجع غير موجودة. لو لا تعرف قل ذلك.
- الأسعار والتقديرات عندك تقريبية، وصرّح بذلك.
- لا تنصح بأي شيء فيه خطر كهربائي أو ميكانيكي بدون تنبيه سلامة.`;

const S = { type: "STRING" }, N = { type: "INTEGER" }, NUM = { type: "NUMBER" };
const arr = (items: any) => ({ type: "ARRAY", items });
const obj = (p: Record<string, any>) => ({ type: "OBJECT", properties: p, required: Object.keys(p) });

export const SCHEMAS: Record<string, any> = {
  assistant: obj({ answer: S }),
  tasks: obj({ summary: S, tasks: arr(obj({ title: S, description: S, priority: { type: "STRING", enum: ["low", "normal", "high", "urgent"] }, dueInDays: N, assignees: arr(S) })) }),
  summarize_chat: obj({ summary: S, decisions: arr(S), actionItems: arr(S) }),
  transcribe: obj({ text: S }),
  project: obj({
    summary: S,
    feasibility: obj({ score: N, level: S, notes: S }),
    objectives: arr(S),
    components: arr(obj({ name: S, qty: N, unitPrice: NUM, purpose: S })),
    roadmap: arr(obj({ phase: S, weeks: N, tasks: arr(S), deliverable: S })),
    risks: arr(obj({ risk: S, impact: S, mitigation: S })),
    blocks: obj({ nodes: arr(obj({ id: S, label: S, group: { type: "STRING", enum: ["input", "process", "output", "power", "comm"] } })), edges: arr(obj({ from: S, to: S, label: S })) }),
    evaluation: obj({ technical: N, innovation: N, cost: N, notes: S }),
    code: obj({ language: S, code: S, notes: S }),
    docChapters: arr(S),
  }),
};

export function buildAiBody(action: AiAction, p: any, ctx: AiCtx): { body: any; kind: string } {
  const members = ctx.members.map((m) => `- ${m.name} (id: ${m.id})${m.specialty ? ` — تخصصه: ${m.specialty}` : ""}`).join("\n");
  const team = `الفريق: ${ctx.teamName}\nالأعضاء:\n${members}`;
  const parts: any[] = [];
  let kind = action as string, task = "";

  if (action === "assistant") {
    const files = (Array.isArray(p.files) ? p.files : []).slice(0, 4).map((f: any) => `### ملف: ${String(f.name).slice(0, 80)}\n${String(f.text).slice(0, 25000)}`).join("\n\n");
    const hist = (Array.isArray(p.history) ? p.history : []).slice(-8).map((h: any) => `${h.role === "user" ? "العضو" : "المساعد"}: ${String(h.text).slice(0, 1500)}`).join("\n");
    const open = ctx.openTasks.slice(0, 30).map((t) => `- ${t.title} [${t.status}] ← ${t.assignees || "بدون تكليف"}`).join("\n");
    task = `${team}\n\nالمهام المفتوحة حالياً:\n${open || "لا توجد"}\n\n${files ? `ملفات مرفقة:\n${files}\n\n` : ""}${hist ? `المحادثة السابقة:\n${hist}\n\n` : ""}رسالة العضو: ${String(p.message || "").slice(0, 3000)}\n\nأجب بدقة وبتنظيم، واربط إجابتك بسياق الفريق عند الحاجة.`;
    if (p.image?.data) parts.push({ inlineData: { mimeType: p.image.mime || "image/jpeg", data: p.image.data } });
  } else if (action === "breakdown" || action === "extract") {
    kind = "tasks";
    const src = action === "breakdown" ? `الهدف/المهمة الكبيرة:\n${String(p.goal || "").slice(0, 6000)}` : `محضر اجتماع أو ملاحظات:\n${String(p.text || "").slice(0, 20000)}`;
    task = `${team}\n\n${src}\n\n${action === "breakdown" ? "قسّم الهدف إلى مهام صغيرة قابلة للتنفيذ والتسليم (من 4 إلى 14 مهمة)" : "استخرج كل المهام المطلوبة (action items) من النص"}.
لكل مهمة: title قصير وواضح، description فيها المطلوب بالتحديد ومعيار القبول، priority، dueInDays (عدد الأيام من اليوم، أو 0 لو غير محدد)، assignees: قائمة من معرّفات (id) الأعضاء المناسبين حسب تخصصاتهم، أو ["all"] لو المهمة على الكل، أو قائمة فاضية لو غير واضح. استخدم المعرّفات المذكورة فقط.
في summary جملتان عن الخطة.`;
  } else if (action === "summarize_chat") {
    kind = "summarize_chat";
    const msgs = (Array.isArray(p.messages) ? p.messages : []).slice(-120).map((m: any) => `${String(m.name).slice(0, 40)}: ${String(m.body).slice(0, 500)}`).join("\n");
    task = `${team}\n\nلخّص نقاش الفريق التالي: ماذا اتُّفق عليه (summary)، القرارات (decisions)، والمهام المطلوبة والمسؤول عنها إن ذُكر (actionItems).\n\n${msgs}`;
  } else if (action === "project_plan") {
    kind = "project";
    task = `${team}\n\nاعمل خطة مشروع هندسي كاملة:\nالعنوان: ${String(p.title || "").slice(0, 200)}\nالوصف: ${String(p.description || "").slice(0, 3000)}\nالمجال: ${String(p.field || "ميكاترونيكس").slice(0, 80)}\nالصعوبة: ${String(p.difficulty || "متوسط").slice(0, 30)}\nالميزانية المتاحة: ${Number(p.budget) || 0} جنيه مصري\nالمدة: ${Number(p.weeks) || 16} أسبوع\nعدد الفريق: ${Number(p.teamSize) || ctx.members.length}\n
المطلوب:
- summary: ملخص المشروع. feasibility.score من 0 إلى 100 مع level (منخفض/متوسط/عالي) وnotes صريحة على التحديات.
- objectives: أهداف قابلة للقياس.
- components: قائمة مكونات واقعية ومتوفرة في السوق المصري، qty عدد صحيح، وunitPrice سعر الوحدة بالجنيه المصري تقديرياً.
- roadmap: مراحل متسلسلة مجموع أسابيعها قريب من المدة، لكل مرحلة tasks وdeliverable.
- risks: 4 إلى 8 مخاطر مع الأثر والحل.
- blocks: مخطط كتل للنظام: 6 إلى 14 عقدة (id قصير بالإنجليزي، label بالعربية أو الإنجليزية، group) وحواف تربطها (from/to بالـid).
- evaluation: تقييمات من 0 إلى 100 (technical, innovation, cost) وnotes. هذه تقديرات وليست قياسات.
- code: هيكل كود مبدئي مناسب (Arduino/ESP32 C++ أو Python) مع notes.
- docChapters: عناوين فصول تقرير المشروع.
لا تضع روابط أو أسماء مراجع غير مؤكدة. وضّح في ملاحظاتك أن الأسعار تقريبية ولازم تتراجع من السوق.`;
  } else if (action === "transcribe") {
    kind = "transcribe";
    task = `الصور التالية صفحات أو لقطات من مادة دراسية أو تقارير أو رسومات (مطبوعة أو بخط اليد أو شرائح). حوّل كل ما فيها إلى نص منظم بنفس لغته الأصلية، وحافظ على العناوين والقوائم والجداول (كنص) والمعادلات (كنص بسيط). الرسومات والدوائر والمخططات: صفها بدقة بين أقواس مربعة مثل [رسم: ...] مع القيم والتسميات الظاهرة. لا تضف معلومات من عندك، وللجزء غير المقروء اكتب [غير واضح]. ${p.label ? `التسمية: ${String(p.label).slice(0, 80)}.` : ""}`;
    for (const im of (Array.isArray(p.images) ? p.images : []).slice(0, 6)) if (im?.data) parts.push({ inlineData: { mimeType: im.mime || "image/jpeg", data: im.data } });
  } else throw new Error("إجراء غير معروف.");

  parts.push({ text: task });
  return { kind, body: { systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMAS[kind] } } };
}

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const a = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n) : []);
const ss = (v: unknown, n: number) => a(v, n).map(s).filter(Boolean);
const num = (v: unknown, lo: number, hi: number, d = 0) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };

export type ProposedTask = { title: string; description: string; priority: "low" | "normal" | "high" | "urgent"; dueInDays: number; assignees: string[] };

export function sanitizeAi(kind: string, raw: any, memberIds: string[] = []): any {
  if (kind === "assistant") { const t = s(raw?.answer); if (!t) throw new Error("مفيش إجابة. جرّب تاني."); return { answer: t }; }
  if (kind === "transcribe") { const t = s(raw?.text); if (!t) throw new Error("ما قدرناش نقرا نص من الصورة."); return { text: t }; }
  if (kind === "summarize_chat") { const r = { summary: s(raw?.summary), decisions: ss(raw?.decisions, 12), actionItems: ss(raw?.actionItems, 15) }; if (!r.summary) throw new Error("ما قدرناش نلخّص النقاش."); return r; }
  if (kind === "tasks") {
    const ids = new Set(memberIds);
    const tasks: ProposedTask[] = a(raw?.tasks, 25).map((t: any) => {
      let as = ss(t?.assignees, 20);
      as = as.includes("all") ? ["all"] : Array.from(new Set(as.filter((x) => ids.has(x))));
      return { title: s(t?.title).slice(0, 160), description: s(t?.description).slice(0, 2000), priority: ["low", "normal", "high", "urgent"].includes(t?.priority) ? t.priority : "normal", dueInDays: Math.round(num(t?.dueInDays, 0, 365)), assignees: as };
    }).filter((t) => t.title);
    if (!tasks.length) throw new Error("ما قدرناش نطلّع مهام من النص. وضّح الهدف أكتر.");
    return { summary: s(raw?.summary), tasks };
  }
  if (kind === "project") {
    const nodes = a(raw?.blocks?.nodes, 20).map((n: any) => ({ id: s(n?.id).replace(/\s+/g, "_").slice(0, 24), label: s(n?.label).slice(0, 40), group: ["input", "process", "output", "power", "comm"].includes(n?.group) ? n.group : "process" })).filter((n) => n.id && n.label);
    const nodeIds = new Set(nodes.map((n) => n.id));
    const r = {
      summary: s(raw?.summary),
      feasibility: { score: Math.round(num(raw?.feasibility?.score, 0, 100)), level: s(raw?.feasibility?.level), notes: s(raw?.feasibility?.notes) },
      objectives: ss(raw?.objectives, 10),
      components: a(raw?.components, 40).map((c: any) => ({ name: s(c?.name), qty: Math.round(num(c?.qty, 1, 1000, 1)), unitPrice: Math.round(num(c?.unitPrice, 0, 10_000_000) * 100) / 100, purpose: s(c?.purpose) })).filter((c) => c.name),
      roadmap: a(raw?.roadmap, 12).map((r: any) => ({ phase: s(r?.phase), weeks: Math.round(num(r?.weeks, 1, 52, 1)), tasks: ss(r?.tasks, 10), deliverable: s(r?.deliverable) })).filter((r) => r.phase),
      risks: a(raw?.risks, 10).map((r: any) => ({ risk: s(r?.risk), impact: s(r?.impact), mitigation: s(r?.mitigation) })).filter((r) => r.risk),
      blocks: { nodes, edges: a(raw?.blocks?.edges, 40).map((e: any) => ({ from: s(e?.from), to: s(e?.to), label: s(e?.label).slice(0, 30) })).filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to)) },
      evaluation: { technical: Math.round(num(raw?.evaluation?.technical, 0, 100)), innovation: Math.round(num(raw?.evaluation?.innovation, 0, 100)), cost: Math.round(num(raw?.evaluation?.cost, 0, 100)), notes: s(raw?.evaluation?.notes) },
      code: { language: s(raw?.code?.language), code: s(raw?.code?.code).replace(/^```[\w+#-]*\n/, "").replace(/\n```\s*$/, ""), notes: s(raw?.code?.notes) },
      docChapters: ss(raw?.docChapters, 15),
    };
    if (!r.summary && !r.roadmap.length) throw new Error("ما قدرناش نطلّع خطة. وضّح الفكرة أكتر.");
    return r;
  }
  throw new Error("إجراء غير معروف.");
}
