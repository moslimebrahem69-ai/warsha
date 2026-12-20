import { sb } from "./supabase";

const BUCKET = "avatars";
const MAX_SIZE = 2 * 1024 * 1024; // 2MB input check before compression

/** Crop to centered square and compress to 400x400 WebP/JPEG */
async function resizeAvatar(file: File): Promise<{ blob: Blob; ext: string; mime: string }> {
  const bitmap = await createImageBitmap(file);
  const size = 400;
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذّر تجهيز الصورة");
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close?.();

  const tryBlob = (type: string, q: number) =>
    new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));

  const webp = await tryBlob("image/webp", 0.86);
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp", mime: "image/webp" };
  const jpg = await tryBlob("image/jpeg", 0.88);
  if (jpg) return { blob: jpg, ext: "jpg", mime: "image/jpeg" };
  throw new Error("تعذّر ضغط الصورة");
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("اختار ملف صورة (JPG / PNG / WebP).");
  if (file.size > MAX_SIZE * 4) throw new Error("حجم الصورة كبير جداً.");

  const { blob, ext, mime } = await resizeAvatar(file);
  const path = `${uid}/avatar.${ext}`;
  const c = sb();

  // Remove alternate extension if switching formats
  const other = ext === "webp" ? `${uid}/avatar.jpg` : `${uid}/avatar.webp`;
  await c.storage.from(BUCKET).remove([other]).catch(() => {});

  const { error: upErr } = await c.storage.from(BUCKET).upload(path, blob, {
    upsert: true,
    contentType: mime,
    cacheControl: "3600",
  });
  if (upErr) throw new Error(upErr.message);

  const { data } = c.storage.from(BUCKET).getPublicUrl(path);
  const url = `${data.publicUrl}?t=${Date.now()}`;

  const { error: dbErr } = await c.from("profiles").update({ avatar_url: url }).eq("id", uid);
  if (dbErr) throw new Error(dbErr.message);
  return url;
}

export async function deleteAvatar(uid: string): Promise<void> {
  const c = sb();
  await c.storage.from(BUCKET).remove([`${uid}/avatar.webp`, `${uid}/avatar.jpg`, `${uid}/avatar.png`]).catch(() => {});
  const { error } = await c.from("profiles").update({ avatar_url: null }).eq("id", uid);
  if (error) throw new Error(error.message);
}
