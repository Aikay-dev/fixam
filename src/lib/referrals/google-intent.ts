import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";
import { optionalReferrerEmailSchema } from "@/lib/validation/auth";
import { REFERRAL_LINK_COOKIE, REFERRAL_CODE_PATTERN } from "./shared";

export const GOOGLE_SIGNUP_COOKIE = "fixxam-google-signup";
export const googleSignupSchema = z.object({
  role: z.enum(["customer", "artisan"]),
  referrerEmail: optionalReferrerEmailSchema,
  referralCode: z.string().regex(REFERRAL_CODE_PATTERN).optional(),
});

export async function consumeGoogleSignupIntent() {
  const store = await cookies();
  const raw = store.get(GOOGLE_SIGNUP_COOKIE)?.value;
  const referralCode = store.get(REFERRAL_LINK_COOKIE)?.value;
  store.delete(REFERRAL_LINK_COOKIE);
  if (!raw)
    return referralCode && REFERRAL_CODE_PATTERN.test(referralCode)
      ? { role: "customer" as const, referralCode }
      : null;
  store.delete(GOOGLE_SIGNUP_COOKIE);
  try {
    const result = googleSignupSchema.safeParse(JSON.parse(raw));
    return result.success
      ? {
          ...result.data,
          ...(referralCode && REFERRAL_CODE_PATTERN.test(referralCode)
            ? { referralCode }
            : {}),
        }
      : null;
  } catch {
    return null;
  }
}
