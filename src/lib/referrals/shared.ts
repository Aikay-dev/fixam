import type { ReferralPhotoRequirements } from "./photos";

export const REFERRAL_REWARD_NAIRA = 500;
export const REFERRAL_WINDOW_MS = 24 * 60 * 60 * 1000;
export const REFERRAL_LINK_COOKIE = "fixxam-referral-link";
export const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9_-]{14}$/;

export type ReferralOnboardingState = {
  userId: string;
  canClaim: boolean;
  expiresAt: string;
  shouldPrompt: boolean;
  hasInviteLink: boolean;
  referral: {
    name: string;
    status: ReferralStatus;
    photos: ReferralPhotoRequirements;
  } | null;
};

export function referralDeadline(createdAt: Date) {
  return new Date(createdAt.getTime() + REFERRAL_WINDOW_MS);
}
export const REFERRAL_STATUSES = [
  "pending",
  "approved",
  "paid",
  "rejected",
] as const;
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

export const REFERRAL_LABELS: Record<ReferralStatus, string> = {
  pending: "Pending review",
  approved: "Approved · awaiting payment",
  paid: "Paid",
  rejected: "Rejected",
};

export function formatNaira(amount: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export type ReferralTotals = {
  total: number;
  pending: number;
  approved: number;
  paid: number;
  rejected: number;
  expectedNaira: number;
  underReviewNaira: number;
  approvedNaira: number;
  paidNaira: number;
  payableApproved: number;
  photoBlockedApproved: number;
};

export function referralTotals(
  rows: {
    status: ReferralStatus;
    amountNaira: number;
    count: number;
    photoEligible?: boolean;
  }[],
): ReferralTotals {
  const totals: ReferralTotals = {
    total: 0,
    pending: 0,
    approved: 0,
    paid: 0,
    rejected: 0,
    expectedNaira: 0,
    underReviewNaira: 0,
    approvedNaira: 0,
    paidNaira: 0,
    payableApproved: 0,
    photoBlockedApproved: 0,
  };
  for (const row of rows) {
    totals.total += row.count;
    totals[row.status] += row.count;
    if (row.status === "pending") totals.underReviewNaira += row.amountNaira;
    if (row.status === "approved") {
      if (row.photoEligible === true) {
        totals.approvedNaira += row.amountNaira;
        totals.payableApproved += row.count;
      } else totals.photoBlockedApproved += row.count;
    }
    if (row.status === "paid") totals.paidNaira += row.amountNaira;
  }
  totals.expectedNaira = totals.approvedNaira;
  return totals;
}

export function referralPage(value: string | string[] | undefined) {
  const page = Number(Array.isArray(value) ? value[0] : value);
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100_000) : 1;
}
