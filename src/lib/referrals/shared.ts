export const REFERRAL_REWARD_NAIRA = 500;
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
};

export function referralTotals(
  rows: { status: ReferralStatus; amountNaira: number; count: number }[],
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
  };
  for (const row of rows) {
    totals.total += row.count;
    totals[row.status] += row.count;
    if (row.status === "pending") totals.underReviewNaira += row.amountNaira;
    if (row.status === "approved") totals.approvedNaira += row.amountNaira;
    if (row.status === "paid") totals.paidNaira += row.amountNaira;
  }
  totals.expectedNaira = totals.underReviewNaira + totals.approvedNaira;
  return totals;
}

export function referralPage(value: string | string[] | undefined) {
  const page = Number(Array.isArray(value) ? value[0] : value);
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100_000) : 1;
}
