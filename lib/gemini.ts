export const MODELS = (primary?: string) => Array.from(new Set([primary || "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]));

export function explain(status: number, text: string) {
  if (/API key/i.test(text) || status === 401 || status === 403) return "مفتاح الـ API غير صالح أو غير مصرّح له.";
  if (status === 400) return "الطلب مرفوض (ممكن الملف كبير أو فيه محتوى غير مدعوم).";
  if (status === 404) return "الموديلات المضبوطة غير متاحة، غيّر GEMINI_MODEL.";
  if (status === 429) return "الحد المجاني خلص مؤقتاً. جرّب بعد دقيقة أو استخدم مفتاحك الخاص من الإعدادات.";
  if (status === 503) return "خدمة الذكاء الاصطناعي مشغولة، جرّب بعد دقيقة.";
  return "تعذّر تنفيذ الطلب الآن، جرّب مرة أخرى.";
}

export type Gen = { ok: true; text: string } | { ok: false; status: number; message: string };

export async function generate(body: any, key: string, primary?: string): Promise<Gen> {
  let last = 0, lastText = "";
  const models = MODELS(primary);
  outer: for (let m = 0; m < models.length; m++) {
    for (let attempt = 0; attempt < (m === 0 ? 2 : 1); attempt++) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${models[m]}:generateContent`, {
          method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body),
        });
        if (r.ok) {
          const d = await r.json();
          const text = (d?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? "").join("");
          if (text) return { ok: true, text };
          last = 502; lastText = "empty";
        } else {
          last = r.status; lastText = (await r.text()).slice(0, 300);
          console.error("Gemini error", models[m], last, lastText);
          if (last === 401 || last === 403 || /API key/i.test(lastText)) break outer;
          if (last !== 429 && last < 500) break;
        }
      } catch (e) { console.error("Gemini fetch failed", models[m], e); }
      await new Promise((res) => setTimeout(res, 800 * (attempt + 1)));
    }
  }
  return { ok: false, status: last, message: `${explain(last, lastText)}${last ? ` (رمز ${last})` : ""}` };
}
