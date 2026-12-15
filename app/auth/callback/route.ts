import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const allowedOtpTypes = new Set<EmailOtpType>([
  "signup",
  "recovery",
  "invite",
  "magiclink",
  "email",
  "email_change",
]);

function safeNextPath(value: string | null) {
  return value && ["/app", "/reset-password"].includes(value) ? value : "/app";
}

function loginWithError(origin: string, reason: string) {
  const destination = new URL("/login", origin);
  destination.searchParams.set("error", "recovery");
  destination.searchParams.set("reason", reason);
  return NextResponse.redirect(destination);
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");
  const next = safeNextPath(searchParams.get("next"));

  try {
    const supabase = await createClient();

    // Token-hash verification does not depend on a PKCE verifier stored in
    // the browser that originally requested the email. This is important for
    // email links opened from Gmail or another in-app browser on mobile.
    if (tokenHash) {
      if (!otpType || !allowedOtpTypes.has(otpType as EmailOtpType)) {
        console.error("[KINETIC auth callback] Invalid or missing OTP type.");
        return loginWithError(origin, "invalid_token_type");
      }

      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: otpType as EmailOtpType,
      });

      if (error) {
        console.error("[KINETIC auth callback] Token verification failed:", error.message);
        return loginWithError(origin, "verification_failed");
      }

      return NextResponse.redirect(new URL(next, origin));
    }

    // Retain PKCE code exchange for existing confirmation links and OAuth flows.
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        console.error("[KINETIC auth callback] Code exchange failed:", error.message);
        return loginWithError(origin, "exchange_failed");
      }

      return NextResponse.redirect(new URL(next, origin));
    }

    console.error("[KINETIC auth callback] Missing authorization code or token hash.");
    return loginWithError(origin, "missing_token");
  } catch (error) {
    console.error("[KINETIC auth callback] Unexpected callback error:", error);
    return loginWithError(origin, "callback_error");
  }
}
