import "server-only";

import { Types } from "mongoose";
import { nanoid } from "nanoid";
import { connectDB } from "@/lib/db";
import { User } from "@/models/user";
import { ArtisanProfile } from "@/models/artisan-profile";
import { clientEnv, isProduction } from "@/lib/env";
import { SITE } from "@/lib/constants";
import {
  referralDeadline,
  referralTotals,
  REFERRAL_WINDOW_MS,
  REFERRAL_CODE_PATTERN,
  type ReferralStatus,
  type ReferralOnboardingState,
} from "./shared";

export class ReferralError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export async function resolveReferrer(
  referrerEmail?: string,
  ownEmail?: string,
) {
  if (!referrerEmail) return null;
  const email = referrerEmail.trim().toLowerCase();
  if (email === ownEmail?.trim().toLowerCase()) {
    throw new ReferralError(
      "You cannot refer yourself. Leave the referral field empty.",
    );
  }
  await connectDB();
  const referrer = await User.findOne({
    email,
    status: "active",
    emailVerified: { $ne: null },
  })
    .select("_id")
    .lean()
    .exec();
  if (!referrer) {
    throw new ReferralError(
      "Use the email of an existing, verified Fixxam member, or leave this field empty.",
    );
  }
  return { referrerUserId: referrer._id, source: "email" as const };
}

export async function resolveReferrerCode(code?: string, ownEmail?: string) {
  if (!code || !REFERRAL_CODE_PATTERN.test(code)) return null;
  await connectDB();
  const referrer = await User.findOne({
    referralCode: code,
    status: "active",
    emailVerified: { $ne: null },
  })
    .select("_id email")
    .lean()
    .exec();
  if (!referrer || referrer.email === ownEmail?.trim().toLowerCase())
    return null;
  return { referrerUserId: referrer._id, source: "link" as const };
}

export async function getReferralInvite(userId: string) {
  await connectDB();
  // Old accounts receive their stable code on demand; no user backfill needed.
  let person = await User.findById(userId)
    .select("referralCode")
    .lean()
    .orFail()
    .exec();
  for (let attempt = 0; !person.referralCode && attempt < 4; attempt++) {
    try {
      await User.updateOne(
        { _id: userId, referralCode: null },
        { $set: { referralCode: nanoid(14) } },
      );
    } catch (error) {
      if (!(
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === 11000
      ))
        throw error;
    }
    person = await User.findById(userId)
      .select("referralCode")
      .lean()
      .orFail()
      .exec();
  }
  if (!person.referralCode)
    throw new ReferralError("Could not create an invite link. Try again.", 500);
  const origin = isProduction ? SITE.url : clientEnv.NEXT_PUBLIC_SITE_URL;
  return {
    code: person.referralCode,
    url: new URL(`/r/${person.referralCode}`, origin).toString(),
  };
}

export async function getReferralOnboarding(
  userId: string,
  inviteCode?: string,
): Promise<ReferralOnboardingState> {
  await connectDB();
  const person = await User.findById(userId)
    .select("email status createdAt referral referralPromptDismissedAt")
    .lean()
    .exec();
  if (!person || person.status !== "active")
    throw new ReferralError("Account unavailable.", 403);
  const expiresAt = referralDeadline(person.createdAt);
  const inWindow =
    person.createdAt.getTime() <= Date.now() &&
    expiresAt.getTime() > Date.now();
  const referrer = person.referral
    ? await User.findById(person.referral.referrerUserId)
        .select("name")
        .lean()
        .exec()
    : null;
  return {
    userId,
    canClaim: inWindow && !person.referral,
    expiresAt: expiresAt.toISOString(),
    shouldPrompt: inWindow && !person.referralPromptDismissedAt,
    hasInviteLink:
      inWindow &&
      !person.referral &&
      Boolean(await resolveReferrerCode(inviteCode, person.email)),
    referral: person.referral
      ? {
          name: referrer?.name || "Your referrer",
          status: person.referral.status,
        }
      : null,
  };
}

export async function claimReferral(
  userId: string,
  input: { email?: string; code?: string },
) {
  await connectDB();
  const person = await User.findById(userId)
    .select("email status createdAt referral")
    .lean()
    .exec();
  if (!person || person.status !== "active")
    throw new ReferralError("Account unavailable.", 403);
  if (person.referral)
    throw new ReferralError(
      "A referrer is already saved for your account.",
      409,
    );
  const now = new Date();
  if (person.createdAt > now || referralDeadline(person.createdAt) <= now) {
    throw new ReferralError("Your 24-hour referral window has ended.", 410);
  }
  const referral = input.code
    ? await resolveReferrerCode(input.code, person.email)
    : await resolveReferrer(input.email, person.email);
  if (!referral)
    throw new ReferralError(
      "Enter a valid referrer email or use a valid invite link.",
    );
  const updated = await User.findOneAndUpdate(
    {
      _id: userId,
      status: "active",
      referral: null,
      createdAt: {
        $gt: new Date(now.getTime() - REFERRAL_WINDOW_MS),
        $lte: now,
      },
    },
    { $set: { referral: { ...referral, attributedAt: now } } },
    { returnDocument: "after", runValidators: true },
  )
    .select("referral")
    .lean()
    .exec();
  if (!updated)
    throw new ReferralError(
      "A referrer is already saved or your 24-hour window has ended.",
      409,
    );
  // The referrer may be added after this professional was approved earlier
  // in the same 24-hour signup window. Apply that existing approval too.
  const professional = await ArtisanProfile.findOne({
    userId,
    status: "approved",
    reviewedBy: { $ne: null },
  })
    .select("reviewedBy")
    .lean()
    .exec();
  if (professional?.reviewedBy) {
    const { approveProfessionalReferral } = await import("./professional");
    if (
      await approveProfessionalReferral(userId, String(professional.reviewedBy))
    ) {
      return (
        await User.findById(userId).select("referral").lean().orFail().exec()
      ).referral;
    }
  }
  return updated.referral;
}

export async function getReferralTotals(referrerUserId?: string) {
  await connectDB();
  const match = referrerUserId
    ? { "referral.referrerUserId": new Types.ObjectId(referrerUserId) }
    : { "referral.referrerUserId": { $ne: null } };
  const rows = await User.aggregate<{
    _id: ReferralStatus;
    count: number;
    amountNaira: number;
  }>([
    { $match: match },
    {
      $group: {
        _id: "$referral.status",
        count: { $sum: 1 },
        amountNaira: { $sum: "$referral.amountNaira" },
      },
    },
  ]).exec();
  return referralTotals(rows.map((row) => ({ ...row, status: row._id })));
}

export type ReferralDecision = {
  action: "approve" | "reject" | "mark_paid";
  reason?: string;
  paymentReference?: string;
};

/** Conditional updates prevent two reviewers paying/rejecting the same row. */
export async function decideReferral(
  userId: string,
  adminUserId: string,
  decision: ReferralDecision,
) {
  await connectDB();
  const person = await User.findById(userId)
    .select("referral emailVerified status")
    .lean()
    .exec();
  if (!person?.referral) throw new ReferralError("Referral not found.");
  const current = person.referral.status;
  const { action } = decision;
  if (
    (action === "approve" && current !== "pending") ||
    (action === "mark_paid" && current !== "approved") ||
    (action === "reject" && current !== "pending" && current !== "approved")
  ) {
    throw new ReferralError(
      "This referral has already changed. Refresh the page before trying again.",
    );
  }
  if (action === "reject" && !decision.reason?.trim()) {
    throw new ReferralError("Enter a rejection reason for the referrer.");
  }
  if (action !== "reject") {
    const referrer = await User.findById(person.referral.referrerUserId)
      .select("status emailVerified")
      .lean()
      .exec();
    if (
      !person.emailVerified ||
      person.status !== "active" ||
      !referrer?.emailVerified ||
      referrer.status !== "active"
    ) {
      throw new ReferralError(
        "Both accounts must be active with verified emails before approval or payment.",
      );
    }
  }
  const next =
    action === "approve"
      ? "approved"
      : action === "mark_paid"
        ? "paid"
        : "rejected";
  const now = new Date();
  const note =
    action === "reject"
      ? decision.reason!.trim()
      : (decision.paymentReference?.trim() ?? "");
  const fields: Record<string, unknown> = { "referral.status": next };
  if (action === "mark_paid") {
    fields["referral.paidAt"] = now;
    fields["referral.paidBy"] = adminUserId;
    fields["referral.paymentReference"] = note;
  } else {
    fields["referral.reviewedAt"] = now;
    fields["referral.reviewedBy"] = adminUserId;
    fields["referral.rejectionReason"] = action === "reject" ? note : "";
  }
  const updated = await User.findOneAndUpdate(
    { _id: userId, "referral.status": current },
    {
      $set: fields,
      $push: {
        "referral.history": {
          from: current,
          to: next,
          adminUserId,
          at: now,
          note,
        },
      },
    },
    { returnDocument: "after", runValidators: true },
  )
    .select("referral")
    .lean()
    .exec();
  if (!updated)
    throw new ReferralError(
      "Another admin updated this referral. Refresh the page.",
    );
  return {
    before: current,
    after: next,
    amountNaira: person.referral.amountNaira,
    note,
  };
}
