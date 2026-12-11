// ============================================================================
// supabase/functions/play-signin/index.ts
//
// Sign-in by email link for Shark Fantasy players (11 Dec 2026). Deployed with
// verify_jwt off; it does its own checks.
//
//   POST JSON {email, website}   website is a honeypot: filled in = pretend.
//
// Creates the account if the address has none (the site's own login form
// never does), makes a one-time sign-in token with the admin API and sends a
// link to /shark-fantasy?sf_login=<token> through Resend. The page exchanges
// the token for a session (supabase.auth.verifyOtp). The answer is always
// {ok:true} for a well-formed address, so it never says whether an address
// has an account. Rate limits: public.play_signin_admit; the email allowance
// is the one the FPL list uses (email_quota_take).
//
// New accounts are ordinary signed-in users: every admin page, function and
// write policy checks is_admin() / require_admin() (audited 11 Dec 2026).
// ============================================================================
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://fixtureshark.com";
const FROM = "FixtureShark <play@mail.fixtureshark.com>";

const allowedOrigin = (o: string | null) =>
  o && (/^https:\/\/(www\.)?fixtureshark\.com$/.test(o) || /^https:\/\/[a-z0-9-]+--[a-z0-9-]+\.netlify\.app$/.test(o) ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) ? o : SITE;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function message(link: string) {
  return {
    subject: "Your Shark Fantasy sign-in link",
    html: `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
      `<body style="margin:0;padding:0;background:#ffffff"><div style="max-width:560px;margin:0 auto;padding:20px 16px;` +
      `font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111418">` +
      `<p>Here is your link to sign in and play <b>Shark Fantasy</b>, FixtureShark's fantasy football game.</p>` +
      `<p><a href="${esc(link)}" style="display:inline-block;background:#111418;color:#3ddc84;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:700">Sign in and play</a></p>` +
      `<p style="color:#59606a;font-size:13px">The link works once and stops working after an hour. Didn't ask for this? Ignore it: nothing happens.</p>` +
      `<p style="color:#59606a;font-size:13px">FixtureShark · <a href="${SITE}/privacy" style="color:#0a6b34">Privacy</a></p></div></body></html>`,
    text: `Sign in and play Shark Fantasy: ${link}\n\nThe link works once and stops working after an hour. Didn't ask for this? Ignore it.\n\nPrivacy: ${SITE}/privacy`,
  };
}

Deno.serve(async (req) => {
  const cors = {
    "Access-Control-Allow-Origin": allowedOrigin(req.headers.get("origin")),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ ok: false }, 405);

  let body: { email?: string; website?: string };
  try { body = await req.json(); } catch { return json({ ok: false, reason: "invalid" }, 400); }
  if (body.website) return json({ ok: true });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || (req.headers.get("cf-connecting-ip") ?? "");
  const { data: admit, error: admitError } = await sb.rpc("play_signin_admit", { p_email: String(body.email ?? ""), p_ip: ip });
  if (admitError) { console.error("play_signin_admit", admitError.message); return json({ ok: false, reason: "error" }, 500); }
  if (admit?.reason === "invalid") return json({ ok: false, reason: "invalid" }, 400);
  if (!admit?.ok) return json({ ok: true });
  const email = String(admit.email);

  // An existing address answers "already registered": that is fine.
  // app_metadata.source lets the sign-up guard on auth.users (private.reject_unlisted_signup) through.
  const { error: createError } = await sb.auth.admin.createUser({ email, email_confirm: true, app_metadata: { source: "play-signin" } });
  if (createError && !/already|registered|exists/i.test(createError.message)) {
    console.error("createUser", createError.message);
    return json({ ok: false, reason: "error" }, 500);
  }
  const { data: link, error: linkError } = await sb.auth.admin.generateLink({ type: "magiclink", email });
  const token = link?.properties?.hashed_token;
  if (linkError || !token) { console.error("generateLink", linkError?.message); return json({ ok: false, reason: "error" }, 500); }

  const key = Deno.env.get("RESEND_API_KEY");
  const { data: allowed } = await sb.rpc("email_quota_take", { p_n: 1 });
  if (!key || Number(allowed ?? 0) < 1) {
    await sb.rpc("email_log_failure", { p_send_id: null, p_kind: "play_signin", p_http_status: null, p_error: key ? "daily or monthly allowance reached" : "RESEND_API_KEY not set", p_recipients: 1 });
    return json({ ok: false, reason: "busy" }, 503);
  }
  const m = message(`${SITE}/shark-fantasy?sf_login=${encodeURIComponent(token)}`);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [email], subject: m.subject, html: m.html, text: m.text }),
    signal: AbortSignal.timeout(15_000),
  }).catch((e) => ({ ok: false, status: 0, text: () => Promise.resolve(String(e)) }) as unknown as Response);
  if (!res.ok) {
    await sb.rpc("email_log_failure", { p_send_id: null, p_kind: "play_signin", p_http_status: res.status || null, p_error: (await res.text()).slice(0, 400), p_recipients: 1 });
    return json({ ok: false, reason: "busy" }, 503);
  }
  return json({ ok: true });
});
