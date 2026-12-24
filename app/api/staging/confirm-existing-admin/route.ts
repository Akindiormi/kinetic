import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_ID = "cdabf0fe-4d8a-4bae-b9f2-39904cd7b031";
const ADMIN_EMAIL = "adminkinetic001@gmail.com";
const STAGING_HOST = "luwwvnnasrtcvbzaujrp.supabase.co";

function html(message = "") {
  return new NextResponse(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>KINETIC staging account repair</title></head><body style="font-family:system-ui;max-width:520px;margin:48px auto;padding:24px;color:#161616"><h2>KINETIC staging account repair</h2><p>This one-time tool only confirms the existing staging admin email. It does not change passwords, roles, or production.</p>${message ? `<p role="status">${message}</p>` : ""}<form method="POST"><label for="token">One-time repair token</label><br><input id="token" name="token" type="password" required autocomplete="off" style="box-sizing:border-box;width:100%;padding:12px;margin:12px 0"><button type="submit" style="padding:12px 18px">Confirm staging admin email</button></form></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store, max-age=0" } }
  );
}

export async function GET() {
  return html();
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const form = await request.formData();
  const suppliedToken = String(form.get("token") ?? "");
  const expectedToken = process.env.KINETIC_STAGING_FIX_TOKEN ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  if (!expectedToken || !serviceKey || !url) {
    return html("Setup incomplete. The staging-only Vercel environment variables are missing.");
  }

  const supplied = Buffer.from(suppliedToken);
  const expected = Buffer.from(expectedToken);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  let host = "";
  try {
    host = new URL(url).host;
  } catch {
    return new NextResponse("Staging configuration is invalid.", { status: 500 });
  }
  if (host !== STAGING_HOST) {
    return new NextResponse("Refusing to run: this deployment is not connected to KINETIC staging.", { status: 409 });
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await supabase.auth.admin.updateUserById(ADMIN_ID, {
    email_confirm: true,
  });

  if (error || data.user?.email?.toLowerCase() !== ADMIN_EMAIL) {
    return html("Confirmation failed. No role or password changes were made.");
  }

  return html("Success. The existing staging admin email is now confirmed. You can sign in to the KINETIC staging app.");
}
