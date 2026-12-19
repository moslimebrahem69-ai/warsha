import { cleanText, docxText, pdfPages, pptxText, stripHtml } from "./extract";
import { callAi } from "./ai";
export type Ingested = { name: string; kind: "pdf" | "docx" | "pptx" | "text" | "image"; chars: number; text: string; pages?: number; thumb?: string };
export type Progress = (msg: string) => void;

const MAX_BYTES = 30 * 1024 * 1024, MAX_CHARS = 200_000;
const TEXT_EXT = ["txt", "md", "markdown", "csv", "tsv", "json", "xml", "html", "htm", "srt", "vtt", "log", "yml", "yaml", "ini", "py", "js", "ts", "c", "cpp", "h", "hpp", "java", "cs", "rs", "go", "php", "rb", "sql", "m", "v", "vhd", "ino", "tex"];
const IMG_EXT = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "heic", "heif"];

async function toJpeg(src: Blob | HTMLCanvasElement, maxDim: number, q: number): Promise<{ b64: string; thumb: string }> {
  let w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void;
  if (src instanceof HTMLCanvasElement) { w = src.width; h = src.height; draw = (c, W, H) => c.drawImage(src, 0, 0, W, H); }
  else {
    const bmp = await createImageBitmap(src);
    w = bmp.width; h = bmp.height; draw = (c, W, H) => c.drawImage(bmp, 0, 0, W, H);
  }
  const k = Math.min(1, maxDim / Math.max(w, h)), c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); draw(ctx, c.width, c.height);
  const t = document.createElement("canvas"), tk = Math.min(1, 160 / Math.max(c.width, c.height));
  t.width = Math.round(c.width * tk); t.height = Math.round(c.height * tk);
  t.getContext("2d")!.drawImage(c, 0, 0, t.width, t.height);
  return { b64: c.toDataURL("image/jpeg", q).split(",")[1], thumb: t.toDataURL("image/jpeg", 0.6) };
}

export async function resizeImage(file: Blob) { const r = await toJpeg(file, 1400, 0.78); return { b64: r.b64, thumb: r.thumb }; }

async function transcribe(images: string[], label: string) {
  const r = await callAi("transcribe", { images: images.map((data) => ({ mime: "image/jpeg", data })), label });
  return r.text as string;
}

export async function ingestFile(file: File, onProgress: Progress): Promise<Ingested> {
  const name = file.name, ext = (name.split(".").pop() || "").toLowerCase();
  if (file.size > MAX_BYTES) throw new Error(`${name}: الملف أكبر من 30MB.`);
  const finish = (kind: Ingested["kind"], text: string, extra: Partial<Ingested> = {}): Ingested => {
    text = cleanText(text);
    if (text.length < 20) throw new Error(`${name}: ما لقيناش نص في الملف.`);
    return { name, kind, text: text.slice(0, MAX_CHARS), chars: Math.min(text.length, MAX_CHARS), ...extra };
  };

  if (file.type.startsWith("image/") || IMG_EXT.includes(ext)) {
    onProgress("بنصغّر الصورة...");
    const { b64, thumb } = await toJpeg(file, 1600, 0.8);
    onProgress("بنقرا النص من الصورة...");
    return finish("image", await transcribe([b64], name), { thumb });
  }

  if (ext === "pdf") {
    onProgress("بنفتح الـ PDF...");
    const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
    const buf = new Uint8Array(await file.arrayBuffer());
    const { doc, total, pages } = await pdfPages(pdfjs, buf);
    const out: string[] = pages.map((t, i) => (t.length >= 30 ? `[صفحة ${i + 1}]\n${t}` : ""));
    const scanned = pages.map((t, i) => (t.length < 30 ? i : -1)).filter((i) => i >= 0).slice(0, 20);
    if (scanned.length) {
      for (let s = 0; s < scanned.length; s += 4) {
        const batch = scanned.slice(s, s + 4);
        onProgress(`بنقرا صفحات ممسوحة (${Math.min(s + 4, scanned.length)}/${scanned.length})...`);
        const imgs: string[] = [];
        for (const i of batch) {
          const page = await doc.getPage(i + 1), vp = page.getViewport({ scale: 1.5 });
          const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
          await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          imgs.push((await toJpeg(c, 1500, 0.72)).b64);
        }
        const txt = await transcribe(imgs, `${name} صفحات ${batch[0] + 1}-${batch[batch.length - 1] + 1}`);
        out[batch[0]] = `[صفحات ${batch[0] + 1}-${batch[batch.length - 1] + 1}]\n${txt}`;
      }
    }
    return finish("pdf", out.filter(Boolean).join("\n\n"), { pages: total });
  }

  if (ext === "docx") {
    onProgress("بنقرا ملف Word...");
    const mammoth = (await import("mammoth/mammoth.browser")).default;
    return finish("docx", await docxText(await file.arrayBuffer(), mammoth));
  }
  if (ext === "pptx") {
    onProgress("بنقرا الشرائح...");
    const r = await pptxText(await file.arrayBuffer());
    return finish("pptx", r.text, { pages: r.slides });
  }
  if (["doc", "ppt", "xls", "xlsx", "rtf", "odt"].includes(ext)) throw new Error(`${name}: الصيغة دي مش مدعومة. احفظه كـ PDF أو DOCX أو PPTX وارفعه تاني.`);
  if (file.type.startsWith("text/") || TEXT_EXT.includes(ext)) {
    onProgress("بنقرا النص...");
    const t = await file.text();
    return finish("text", ext === "html" || ext === "htm" ? stripHtml(t) : t);
  }
  throw new Error(`${name}: نوع الملف مش مدعوم.`);
}

export function ingestText(name: string, text: string): Ingested {
  const t = cleanText(text);
  if (t.length < 20) throw new Error("النص قصير جداً.");
  return { name, kind: "text", text: t.slice(0, MAX_CHARS), chars: Math.min(t.length, MAX_CHARS) };
}
