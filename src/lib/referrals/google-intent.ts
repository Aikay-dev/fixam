import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";
import { optionalReferrerEmailSchema } from "@/lib/validation/auth";

export const GOOGLE_SIGNUP_COOKIE = "fixxam-google-signup";
export const googleSignupSchema = z.object({
  role: z.enum(["customer", "artisan"]),
  referrerEmail: optionalReferrerEmailSchema,
});

export async function consumeGoogleSignupIntent() {
  const store = await cookies();
  const raw = store.get(GOOGLE_SIGNUP_COOKIE)?.value;
  if (!raw) return null;
  store.delete(GOOGLE_SIGNUP_COOKIE);
  try {
    const result = googleSignupSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
