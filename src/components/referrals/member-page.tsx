import { requireUser } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { getReferralTotals, getReferralInvite } from "@/lib/referrals/service";
import {
  formatNaira,
  referralPage,
  REFERRAL_REWARD_NAIRA,
} from "@/lib/referrals/shared";
import { User } from "@/models/user";
import { ReferralStatusBadge } from "./status";
import { ReferralSummary } from "./summary";
import { ReferralPagination } from "./pagination";
import { ReferralClaimCard } from "./onboarding";
import { ReferralInviteLink } from "./invite-link";
import { ArtisanProfile } from "@/models/artisan-profile";
import { referralPhotoRequirements } from "@/lib/referrals/photos";
import { ReferralPhotoChecklist } from "./photo-requirements";

export async function MemberReferralsPage({
  page: pageParam,
  path,
}: {
  page?: string | string[];
  path: string;
}) {
  const user = await requireUser(path);
  await connectDB();
  const totals = await getReferralTotals(user.id);
  const invite = await getReferralInvite(user.id);
  const pages = Math.max(1, Math.ceil(totals.total / 20));
  const page = Math.min(referralPage(pageParam), pages);
  const people = await User.find({ "referral.referrerUserId": user.id })
    .select(
      "name email emailVerified createdAt referral.status referral.amountNaira referral.rejectionReason referral.paidAt",
    )
    .sort({ createdAt: -1 })
    .skip((page - 1) * 20)
    .limit(20)
    .lean()
    .exec();
  const professionals = await ArtisanProfile.find({
    userId: { $in: people.map((person) => person._id) },
  })
    .select("userId avatar portfolio")
    .lean()
    .exec();
  const professionalByUserId = new Map(
    professionals.map((profile) => [String(profile.userId), profile]),
  );

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My referrals</h1>
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
          Earn {formatNaira(REFERRAL_REWARD_NAIRA)} for each genuine referral
          approved by Fixxam. Payments are made manually.
        </p>
        <p className="text-muted-foreground mt-1 text-sm">
          Each referred professional must have a profile photo (DP) and at least
          3 different work photos to qualify.
        </p>
      </div>
      <ReferralClaimCard />
      <div className="rounded-xl border border-primary/20 bg-accent/30 p-5">
        <h2 className="font-semibold">Invite someone to Fixxam</h2>
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
          Share your personal link, or ask them to enter{" "}
          <strong className="text-foreground break-all">{user.email}</strong> in
          “Who referred you?” after signing up. They have 24 hours to add you.
        </p>
        <ReferralInviteLink url={invite.url} disabled={!user.isVerified} />
        {!user.isVerified ? (
          <p className="text-destructive mt-2 text-sm">
            Verify your email before inviting someone.
          </p>
        ) : null}
      </div>
      <ReferralSummary totals={totals} />
      <section aria-labelledby="referral-history" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="referral-history" className="font-semibold">
            People you referred
          </h2>
          <p className="text-muted-foreground text-sm">
            {totals.total} total · {totals.approved + totals.paid} approved ·{" "}
            {totals.rejected} rejected
          </p>
        </div>
        {people.length === 0 ? (
          <div className="rounded-xl border border-dashed px-5 py-12">
            <p className="font-medium">Your first referral starts here</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Share your invite link with someone joining. Their referral and
              payment status will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y rounded-xl border bg-card">
            {people.map((person) => {
              const referral = person.referral!;
              const photos = referralPhotoRequirements(
                professionalByUserId.get(String(person._id)),
              );
              const [mailbox, domain] = person.email.split("@");
              return (
                <article
                  key={String(person._id)}
                  className="grid gap-3 p-5 sm:grid-cols-[1fr_auto]"
                >
                  <div className="min-w-0">
                    <h3 className="font-medium">
                      {person.name || "Fixxam member"}
                    </h3>
                    <p className="text-muted-foreground mt-0.5 break-all text-sm">
                      {mailbox.slice(0, 2)}***@{domain}
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      Joined{" "}
                      {new Date(person.createdAt).toLocaleDateString("en-NG")} ·{" "}
                      {person.emailVerified
                        ? "Email verified"
                        : "Awaiting email verification"}
                    </p>
                    {referral.status === "rejected" ? (
                      <p className="text-destructive mt-3 text-sm">
                        Reason: {referral.rejectionReason}
                      </p>
                    ) : null}
                    {referral.paidAt ? (
                      <p className="text-muted-foreground mt-2 text-xs">
                        Payment recorded{" "}
                        {new Date(referral.paidAt).toLocaleDateString("en-NG")}
                      </p>
                    ) : null}
                    {referral.status !== "paid" &&
                    referral.status !== "rejected" ? (
                      <div className="mt-2">
                        <ReferralPhotoChecklist photos={photos} />
                      </div>
                    ) : null}
                  </div>
                  <div className="grid content-start justify-items-start gap-2 sm:justify-items-end">
                    <ReferralStatusBadge status={referral.status} />
                    <span className="text-sm font-semibold tabular-nums">
                      {formatNaira(
                        referral.status === "rejected" ||
                          (referral.status === "approved" && !photos.complete)
                          ? 0
                          : referral.amountNaira,
                      )}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {totals.total > 0 ? (
          <ReferralPagination path={path} page={page} pages={pages} />
        ) : null}
      </section>
    </div>
  );
}
