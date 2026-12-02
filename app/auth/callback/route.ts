import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function loginWithError(origin: string, reason: string) {
  const destination = new URL("/login", origin);
  destination.searchParams.set("error", "recovery");
  destination.searchParams.set("reason", reason);
  return NextResponse.redirect(destination);
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next") ?? "/app";
  const next = ["/app", "/reset-password"].includes(requestedNext)
    ? requestedNext
    : "/app";

  if (!code) {
    console.error("[KINETIC auth callback] Missing authorization code.");
    return loginWithError(origin, "missing_code");
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      // Log the provider error server-side for diagnosis; never expose tokens or codes.
      console.error("[KINETIC auth callback] Code exchange failed:", error.message);
      return loginWithError(origin, "exchange_failed");
    }

    return NextResponse.redirect(new URL(next, origin));
  } catch (error) {
    console.error("[KINETIC auth callback] Unexpected callback error:", error);
    return loginWithError(origin, "callback_error");
  }
}
