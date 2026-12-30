import "server-only";

import { recordAudit } from "@/lib/admin/audit";
import { connectDB } from "@/lib/db";
import { ArtisanProfile } from "@/models/artisan-profile";
import { User } from "@/models/user";
import { decideReferral, ReferralError } from "./service";

/** Profile approval authorizes its pending reward once, never a new payout. */
export async function approveProfessionalReferral(
  userId: string,
  adminUserId: string,
  request?: Request,
) {
  await connectDB();
  const [person, professional] = await Promise.all([
    User.findById(userId).select("referral.status").lean().exec(),
    ArtisanProfile.findOne({ userId }).select("status").lean().exec(),
  ]);
  if (
    professional?.status !== "approved" ||
    person?.referral?.status !== "pending"
  )
    return false;
  try {
    const result = await decideReferral(userId, adminUserId, {
      action: "approve",
    });
    await recordAudit({
      adminUserId,
      action: "referral.approve",
      targetType: "User",
      targetId: userId,
      before: { referralStatus: result.before },
      after: { referralStatus: result.after, amountNaira: result.amountNaira },
      note: "Automatically approved with professional listing",
      request,
    });
    return true;
  } catch (error) {
    // Keep an unverified/suspended referral pending. Concurrent reviews and
    // terminal referral decisions must not undo the profile approval either.
    if (error instanceof ReferralError) return false;
    throw error;
  }
}
