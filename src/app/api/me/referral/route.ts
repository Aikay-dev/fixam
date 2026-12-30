import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/lib/auth/session";
import {
  fail,
  forbidden,
  ok,
  parseBody,
  serverError,
  tooManyRequests,
} from "@/lib/api";
import {
  claimReferral,
  getReferralOnboarding,
  ReferralError,
} from "@/lib/referrals/service";
import { REFERRAL_LINK_COOKIE } from "@/lib/referrals/shared";
import { emailSchema } from "@/lib/validation/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { User } from "@/models/user";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("claim_email"), email: emailSchema.max(254) }),
  z.object({ action: z.literal("claim_link") }),
  z.object({ action: z.literal("dismiss") }),
]);

export async function GET() {
  const auth = await authenticateRequest();
  if (!auth.ok)
    return fail(auth.status, "Sign in to add a referrer.", auth.reason);
  try {
    return ok(
      await getReferralOnboarding(
        auth.user.id,
        (await cookies()).get(REFERRAL_LINK_COOKIE)?.value,
      ),
      {
        headers: { "Cache-Control": "no-store, private" },
      },
    );
  } catch (error) {
    if (error instanceof ReferralError)
      return fail(error.status, error.message);
    return serverError();
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return forbidden();
  const auth = await authenticateRequest();
  if (!auth.ok)
    return fail(auth.status, "Sign in to add a referrer.", auth.reason);
  const parsed = await parseBody(request, schema);
  if (!parsed.ok) return parsed.response;
  try {
    const store = await cookies();
    if (parsed.data.action === "dismiss") {
      // Dismissal never closes the 24-hour window or writes an attribution.
      await getReferralOnboarding(auth.user.id);
      await User.updateOne(
        { _id: auth.user.id, referralPromptDismissedAt: null },
        {
          $set: { referralPromptDismissedAt: new Date() },
        },
      );
    } else {
      const limit = await checkRateLimit("referralClaim", auth.user.id);
      if (!limit.allowed)
        return tooManyRequests(
          "Please wait before trying another referrer.",
          limit.resetAt,
        );
      await claimReferral(
        auth.user.id,
        parsed.data.action === "claim_email"
          ? { email: parsed.data.email }
          : { code: store.get(REFERRAL_LINK_COOKIE)?.value },
      );
      store.delete(REFERRAL_LINK_COOKIE);
    }
    return ok(await getReferralOnboarding(auth.user.id), {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch (error) {
    if (error instanceof ReferralError)
      return fail(error.status, error.message);
    console.error("[referral claim] failed", error);
    return serverError();
  }
}
