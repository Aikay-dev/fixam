import { formatNaira, type ReferralTotals } from "@/lib/referrals/shared";

export function ReferralSummary({ totals }: { totals: ReferralTotals }) {
  return (
    <section
      aria-label="Referral earnings"
      className="grid gap-6 rounded-xl border bg-card p-5 sm:grid-cols-2 sm:p-6"
    >
      <div>
        <p className="text-muted-foreground text-sm">Expected payment</p>
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
          {formatNaira(totals.expectedNaira)}
        </p>
        <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
          {formatNaira(totals.underReviewNaira)} under review ·{" "}
          {formatNaira(totals.approvedNaira)} approved and unpaid
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          Subject to review. Rejected and paid referrals are excluded.
        </p>
      </div>
      <div className="border-t pt-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
        <p className="text-muted-foreground text-sm">Paid so far</p>
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
          {formatNaira(totals.paidNaira)}
        </p>
        <p className="text-muted-foreground mt-2 text-xs">
          {totals.paid} referral payment{totals.paid === 1 ? "" : "s"} recorded
          by Fixxam.
        </p>
      </div>
    </section>
  );
}
