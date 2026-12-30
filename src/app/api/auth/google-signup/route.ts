import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  badRequest,
  forbidden,
  getClientIp,
  ok,
  parseBody,
  serverError,
  tooManyRequests,
} from "@/lib/api";
import { features, isProduction } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  GOOGLE_SIGNUP_COOKIE,
  googleSignupSchema,
} from "@/lib/referrals/google-intent";
import { ReferralError, resolveReferrer } from "@/lib/referrals/service";
import {
  REFERRAL_LINK_COOKIE,
  REFERRAL_CODE_PATTERN,
} from "@/lib/referrals/shared";

export async function DELETE(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return forbidden();
  (await cookies()).delete(GOOGLE_SIGNUP_COOKIE);
  return ok({ ok: true });
}

export async function POST(request: NextRequest) {
  // This sets signup context, never a session or authorization grant.
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return forbidden();
  if (!features.google) return badRequest("Google sign-up is unavailable.");
  const parsed = await parseBody(request, googleSignupSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const limit = await checkRateLimit("referralIntent", getClientIp(request));
    if (!limit.allowed)
      return tooManyRequests("Please wait before trying again.", limit.resetAt);
    await resolveReferrer(parsed.data.referrerEmail);
    const store = await cookies();
    const code = store.get(REFERRAL_LINK_COOKIE)?.value;
    store.set(
      GOOGLE_SIGNUP_COOKIE,
      JSON.stringify({
        ...parsed.data,
        referralCode:
          code && REFERRAL_CODE_PATTERN.test(code)
            ? code
            : parsed.data.referralCode,
      }),
      {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        path: "/",
        maxAge: 15 * 60,
      },
    );
    return ok({ ok: true });
  } catch (error) {
    if (error instanceof ReferralError)
      return badRequest(error.message, { referrerEmail: error.message });
    console.error("[google-signup] failed", error);
    return serverError();
  }
}
