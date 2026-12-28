// Supabase Edge Function: notify-turn  (oyun bildirimleri)
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT")!,
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  try {
    const { recipient, game_id, title, body } = await req.json();
    // Sadece gerçek bir oyunun oyuncusuna ve yeni (30 sn içinde) hamlede bildirim gönder
    const { data: g } = await sb.from("games").select("p1,p2,updated_at").eq("id", game_id).maybeSingle();
    if (!g || (g.p1 !== recipient && g.p2 !== recipient)) return new Response("gecersiz", { status: 400 });
    if (Date.now() - Date.parse(g.updated_at) > 30000) return new Response("eski", { status: 400 });

    const { data: subs } = await sb.from("push_subs").select("endpoint,p256dh,auth_key").eq("user_id", recipient);
    const payload = JSON.stringify({ title, body, game_id });
    await Promise.all((subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, payload, { TTL: 3600 });
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint);
      }
    }));
    return new Response("ok");
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
