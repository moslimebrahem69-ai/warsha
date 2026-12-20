import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivate = process.env.VAPID_PRIVATE_KEY;

    if (!url || !anonKey || !serviceKey || !vapidPublic || !vapidPrivate) {
      return NextResponse.json({ ok: false, error: "Push env vars not configured" }, { status: 200 });
    }

    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Verify caller identity using their JWT
    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const senderId = userData.user.id;

    const body = await req.json();
    const { teamId, title, body: msgBody, url: targetUrl = "/", tag = "warsha", toUserIds, excludeSender = true } = body || {};
    if (!teamId || !title) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

    const admin = createClient(url, serviceKey);

    // Ensure sender actually belongs to this team
    const { data: membership } = await admin
      .from("team_members")
      .select("user_id")
      .eq("team_id", teamId)
      .eq("user_id", senderId)
      .maybeSingle();
    if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    let q = admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").eq("team_id", teamId);
    if (Array.isArray(toUserIds) && toUserIds.length > 0) q = q.in("user_id", toUserIds);
    const { data: subs } = await q;

    const targets = (subs ?? []).filter((s) => !(excludeSender && s.user_id === senderId));
    if (targets.length === 0) return NextResponse.json({ ok: true, sent: 0 });

    webpush.setVapidDetails("mailto:warsha@example.com", vapidPublic, vapidPrivate);

    const payload = JSON.stringify({
      title: String(title).slice(0, 100),
      body: String(msgBody || "").slice(0, 220),
      url: String(targetUrl || "/"),
      tag: String(tag || "warsha"),
    });

    const staleIds: string[] = [];
    let sent = 0;

    await Promise.all(
      targets.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload
          );
          sent++;
        } catch (err: any) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            staleIds.push(s.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await admin.from("push_subscriptions").delete().in("id", staleIds);
    }

    return NextResponse.json({ ok: true, sent });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Push error" }, { status: 500 });
  }
}
