import {
  Schema,
  model,
  models,
  type InferSchemaType,
  type Model,
} from "mongoose";

import {
  AUTH_PROVIDERS,
  ROLES,
  USER_STATUSES,
  type Role,
} from "@/lib/constants";
import {
  REFERRAL_REWARD_NAIRA,
  REFERRAL_STATUSES,
} from "@/lib/referrals/shared";

// Attribution is created with the account in one write. One account can have
// only one referrer, including after signup retries or linking Google later.
const referralSchema = new Schema(
  {
    referrerUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    amountNaira: {
      type: Number,
      default: REFERRAL_REWARD_NAIRA,
      immutable: true,
    },
    status: {
      type: String,
      enum: REFERRAL_STATUSES,
      default: "pending",
      required: true,
    },
    rejectionReason: { type: String, default: "", maxlength: 600 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    paidBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    paidAt: { type: Date, default: null },
    paymentReference: { type: String, default: "", maxlength: 160 },
    history: {
      type: [
        new Schema(
          {
            from: { type: String, enum: REFERRAL_STATUSES, required: true },
            to: { type: String, enum: REFERRAL_STATUSES, required: true },
            adminUserId: {
              type: Schema.Types.ObjectId,
              ref: "User",
              required: true,
            },
            at: { type: Date, required: true },
            note: { type: String, default: "", maxlength: 600 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { _id: false },
);

/**
 * A single account type for everyone.
 *
 * Roles are an array rather than a scalar so an artisan can also hire other
 * artisans without needing a second account — which they will, since an
 * electrician still needs a plumber at home.
 */
const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    /** Null for accounts created purely through Google. */
    passwordHash: { type: String, default: null, select: false },

    name: { type: String, trim: true, default: "" },
    image: { type: String, default: null },

    /** Timestamp of successful email verification; null means unverified. */
    emailVerified: { type: Date, default: null },

    roles: {
      type: [String],
      enum: ROLES,
      default: ["customer"],
      index: true,
    },

    /** Customer's own contact number. Unrelated to the gated artisan phone. */
    phone: { type: String, default: null, trim: true },

    status: {
      type: String,
      enum: USER_STATUSES,
      default: "active",
      index: true,
    },

    authProviders: { type: [String], enum: AUTH_PROVIDERS, default: [] },

    lastLoginAt: { type: Date, default: null },

    referral: { type: referralSchema, default: null },

    /** Set by an admin when suspending; surfaced in the suspension email. */
    suspendedReason: { type: String, default: null },

    notificationPrefs: {
      leadAlerts: { type: Boolean, default: true },
      reviewAlerts: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: true },
      marketing: { type: Boolean, default: false },
    },
  },
  { timestamps: true },
);

userSchema.index({ createdAt: -1 });
userSchema.index({ "referral.referrerUserId": 1, createdAt: -1 });
userSchema.index({ "referral.status": 1, createdAt: -1 });

// No manual `_id` — Mongoose supplies it as an ObjectId on both hydrated and
// lean results. Declaring it as a string here makes `{ _id: { $in: [...] } }`
// queries fail to type-check against real ObjectIds.
export type UserDoc = InferSchemaType<typeof userSchema>;

export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema);

export function hasRole(
  user: { roles?: string[] | null } | null | undefined,
  role: Role,
): boolean {
  return Boolean(user?.roles?.includes(role));
}
