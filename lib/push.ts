import { sb } from "./supabase";

const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) arr[i] = raw.charCodeAt(i);
  return arr;
}

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function pushConfigured(): boolean {
  return !!VAPID_PUBLIC;
}

export async function getPushStatus(): Promise<"unsupported" | "unconfigured" | "denied" | "enabled" | "disabled"> {
  if (!pushSupported()) return "unsupported";
  if (!VAPID_PUBLIC) return "unconfigured";
  if (Notification.permission === "denied") return "denied";
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub ? "enabled" : "disabled";
  } catch {
    return "disabled";
  }
}

export async function enablePush(userId: string, teamId: string): Promise<void> {
  if (!pushSupported()) throw new Error("المتصفح ده مش بيدعم الإشعارات.");
  if (!VAPID_PUBLIC) throw new Error("مفتاح NEXT_PUBLIC_VAPID_PUBLIC_KEY مش مضاف لسه في الإعدادات.");

  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("لازم توافق على صلاحية الإشعارات من المتصفح.");

  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC),
    });
  }

  const json = sub.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) throw new Error("تعذّر تجهيز اشتراك الإشعارات.");

  const { error } = await sb()
    .from("push_subscriptions")
    .upsert(
      { user_id: userId, team_id: teamId, endpoint, p256dh, auth },
      { onConflict: "endpoint" }
    );
  if (error) throw new Error(error.message);
}

export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => {});
  await sb().from("push_subscriptions").delete().eq("endpoint", endpoint);
}

/** Fire-and-forget notification trigger to the server API */
export async function sendPushNotification(opts: {
  teamId: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  toUserIds?: string[];
  excludeSender?: boolean;
}) {
  try {
    const { data } = await sb().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(opts),
    });
  } catch {
    // Non-blocking
  }
}
