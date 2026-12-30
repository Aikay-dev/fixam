import "server-only";

import { connectDB } from "@/lib/db";
import {
  claimReferral,
  ReferralError,
  resolveReferrer,
  resolveReferrerCode,
} from "@/lib/referrals/service";
import { User } from "@/models/user";

type GoogleIdentity = {
  email?: string | null;
  name?: string | null;
  image?: string | null;
  emailVerified?: boolean;
};
type SignupIntent = {
  role: "customer" | "artisan";
  referrerEmail?: string;
  referralCode?: string;
};

/** Shared by the real OAuth callback and the isolated integration tests. */
export async function syncGoogleUser(
  identity: GoogleIdentity,
  intent?: SignupIntent | null,
): Promise<boolean> {
  if (identity.emailVerified === false) return false;
  const email = identity.email?.trim().toLowerCase();
  if (!email) return false;
  await connectDB();
  const existing = await User.findOne({ email }).exec();
  if (existing) {
    if (existing.status === "suspended") return false;
    await User.updateOne(
      { _id: existing._id },
      {
        $set: {
          emailVerified: existing.emailVerified ?? new Date(),
          lastLoginAt: new Date(),
          ...(existing.image ? {} : { image: identity.image ?? null }),
          ...(existing.name ? {} : { name: identity.name ?? "" }),
        },
        $addToSet: { authProviders: "google" },
      },
    );
    if (intent?.referralCode && !existing.referral) {
      try {
        await claimReferral(String(existing._id), {
          code: intent.referralCode,
        });
      } catch (error) {
        if (!(error instanceof ReferralError)) throw error;
      }
    }
  } else {
    // Attribution is written only on account creation, never on a later login.
    const referral =
      (await resolveReferrerCode(intent?.referralCode, email)) ??
      (await resolveReferrer(intent?.referrerEmail, email));
    await User.create({
      email,
      name: identity.name ?? "",
      image: identity.image ?? null,
      emailVerified: new Date(),
      roles:
        intent?.role === "artisan" ? ["customer", "artisan"] : ["customer"],
      referral,
      authProviders: ["google"],
      lastLoginAt: new Date(),
    });
  }
  return true;
}
