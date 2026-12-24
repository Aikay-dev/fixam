import "server-only";

import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/models/user";
import { referralTotals, type ReferralStatus } from "./shared";

export class ReferralError extends Error {}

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
  return { referrerUserId: referrer._id };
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
