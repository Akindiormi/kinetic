import { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const allowedTypes: EmailOtpType[] = ["recovery", "signup", "email"];

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type");
  const requestedNext = url.searchParams.get("next") ?? "/app";
  const next = ["/app", "/reset-password"].includes(requestedNext)
    ? requestedNext
    : "/app";

  if (!tokenHash || !rawType || !allowedTypes.includes(rawType as EmailOtpType)) {
    return NextResponse.redirect(new URL("/login?error=confirmation", url.origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: rawType as EmailOtpType,
  });

  if (error) {
    return NextResponse.redirect(new URL("/login?error=confirmation", url.origin));
  }

  const destination = rawType === "recovery" ? "/reset-password" : next;
  return NextResponse.redirect(new URL(destination, url.origin));
}
