import { sb } from "./supabase";

const BUCKET = "avatars";

function extFromMime(mime: string): string {
  if (mime === "image/webp") return "webp";
  if (mime === "image/png") return "png";
  return "jpg";
}

export async function uploadAvatarBlob(uid: string, blob: Blob): Promise<string> {
  const ext = extFromMime(blob.type);
  const path = `${uid}/avatar.${ext}`;
  const c = sb();

  const other = ext === "webp" ? `${uid}/avatar.jpg` : `${uid}/avatar.webp`;
  await c.storage.from(BUCKET).remove([other]).catch(() => {});

  const { error: upErr } = await c.storage.from(BUCKET).upload(path, blob, {
    upsert: true,
    contentType: blob.type || "image/jpeg",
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

export async function uploadTeamLogoBlob(teamId: string, blob: Blob): Promise<string> {
  const ext = extFromMime(blob.type);
  const path = `teams/${teamId}/logo.${ext}`;
  const c = sb();

  const other = ext === "webp" ? `teams/${teamId}/logo.jpg` : `teams/${teamId}/logo.webp`;
  await c.storage.from(BUCKET).remove([other]).catch(() => {});

  const { error: upErr } = await c.storage.from(BUCKET).upload(path, blob, {
    upsert: true,
    contentType: blob.type || "image/jpeg",
    cacheControl: "3600",
  });
  if (upErr) throw new Error(upErr.message);

  const { data } = c.storage.from(BUCKET).getPublicUrl(path);
  const url = `${data.publicUrl}?t=${Date.now()}`;

  const { error: dbErr } = await c.from("teams").update({ logo_url: url }).eq("id", teamId);
  if (dbErr) throw new Error(dbErr.message);
  return url;
}

export async function deleteTeamLogo(teamId: string): Promise<void> {
  const c = sb();
  await c.storage
    .from(BUCKET)
    .remove([`teams/${teamId}/logo.webp`, `teams/${teamId}/logo.jpg`, `teams/${teamId}/logo.png`])
    .catch(() => {});
  const { error } = await c.from("teams").update({ logo_url: null }).eq("id", teamId);
  if (error) throw new Error(error.message);
}
