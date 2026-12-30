import Link from "next/link";
import { getReferralTotals } from "@/lib/referrals/service";
import { ReferralSummary } from "./summary";
import { ReferralClaimCard } from "./onboarding";

export async function ReferralOverview({
  userId,
  href,
}: {
  userId: string;
  href: string;
}) {
  const totals = await getReferralTotals(userId);
  return (
    <section className="grid gap-3" aria-label="My referral earnings">
      <ReferralClaimCard />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Referral earnings</h2>
        <Link href={href} className="text-sm underline underline-offset-4">
          View my referrals
        </Link>
      </div>
      <ReferralSummary totals={totals} />
    </section>
  );
}
