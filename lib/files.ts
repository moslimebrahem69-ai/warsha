import { sb } from "./supabase";

export const BUCKET = "team-files";
export const MAX_BYTES = 50 * 1024 * 1024;

export async function uploadFile(teamId: string, kind: "files" | "tasks" | "chat", file: File) {
  if (file.size > MAX_BYTES) throw new Error(`${file.name}: أكبر من 50MB.`);
  const ext = (file.name.match(/\.[A-Za-z0-9]{1,8}$/)?.[0] || "").toLowerCase();
  const path = `${teamId}/${kind}/${crypto.randomUUID()}${ext}`;
  const { error } = await sb().storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (error) throw new Error(error.message || "فشل الرفع");
  return { path, size: file.size, mime: file.type || "", name: file.name };
}

const cache = new Map<string, { url: string; t: number }>();
export async function signedUrl(path: string, download?: string) {
  const k = `${path}|${download ?? ""}`, c = cache.get(k);
  if (c && Date.now() - c.t < 50 * 60_000) return c.url;
  const { data, error } = await sb().storage.from(BUCKET).createSignedUrl(path, 3600, download ? { download } : undefined);
  if (error || !data) throw new Error("تعذّر فتح الملف");
  cache.set(k, { url: data.signedUrl, t: Date.now() });
  return data.signedUrl;
}
export async function removeFile(path: string) { await sb().storage.from(BUCKET).remove([path]); }
