import JSZip from "jszip";

export const decodeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export const cleanText = (t: string) => t.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

export async function pptxText(buf: ArrayBuffer | Uint8Array): Promise<{ text: string; slides: number }> {
  const zip = await JSZip.loadAsync(buf);
  const num = (n: string) => Number(n.match(/(\d+)\.xml$/)?.[1] ?? 0);
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
  const out: string[] = [];
  for (const [i, name] of slides.entries()) {
    const xml = await zip.files[name].async("string");
    const paras = xml.split(/<\/a:p>/).map((p) => Array.from(p.matchAll(/<a:t[^>]*>([^<]*)<\/a:t>/g)).map((m) => decodeXml(m[1])).join("")).filter((x) => x.trim());
    const notesName = `ppt/notesSlides/notesSlide${num(name)}.xml`;
    let notes = "";
    if (zip.files[notesName]) {
      const nx = await zip.files[notesName].async("string");
      notes = nx.split(/<\/a:p>/).map((p) => Array.from(p.matchAll(/<a:t[^>]*>([^<]*)<\/a:t>/g)).map((m) => decodeXml(m[1])).join("")).filter((x) => x.trim() && !/^\d+$/.test(x.trim())).join("\n");
    }
    out.push(`[شريحة ${i + 1}]\n${paras.join("\n")}${notes ? `\n(ملاحظات: ${notes})` : ""}`);
  }
  return { text: cleanText(out.join("\n\n")), slides: slides.length };
}

export async function docxText(buf: ArrayBuffer, mammoth: any): Promise<string> {
  const r = await mammoth.extractRawText({ arrayBuffer: buf });
  return cleanText(r.value || "");
}

export async function pdfPages(pdfjs: any, data: Uint8Array, maxPages = 300) {
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;
  const total: number = doc.numPages, n = Math.min(total, maxPages), pages: string[] = [];
  for (let p = 1; p <= n; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    pages.push(cleanText(tc.items.map((i: any) => (i.str ?? "") + (i.hasEOL ? "\n" : " ")).join("")));
  }
  return { doc, total, pages };
}

export const stripHtml = (h: string) => cleanText(decodeXml(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, "\n").replace(/<[^>]+>/g, " ")));
