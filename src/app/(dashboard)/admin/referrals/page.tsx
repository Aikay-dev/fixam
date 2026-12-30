import type { Metadata } from "next";
import Link from "next/link";
import { ReferralActions } from "@/components/admin/referral-actions";
import { ReferralPagination } from "@/components/referrals/pagination";
import { ReferralStatusBadge } from "@/components/referrals/status";
import { ReferralSummary } from "@/components/referrals/summary";
import { requireAdmin } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { getReferralTotals } from "@/lib/referrals/service";
import {
  formatNaira,
  referralPage,
  REFERRAL_LABELS,
  REFERRAL_STATUSES,
  REFERRAL_REWARD_NAIRA,
  type ReferralStatus,
} from "@/lib/referrals/shared";
import { User } from "@/models/user";
import { ArtisanProfile } from "@/models/artisan-profile";
import { referralPhotoRequirements } from "@/lib/referrals/photos";

export const metadata: Metadata = {
  title: "Referrals",
  robots: { index: false, follow: false },
};

export default async function AdminReferralsPage(
  props: PageProps<"/admin/referrals">,
) {
  await requireAdmin("/admin/referrals");
  const sp = await props.searchParams;
  const rawStatus = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const status = REFERRAL_STATUSES.includes(rawStatus as ReferralStatus)
    ? (rawStatus as ReferralStatus)
    : undefined;
  await connectDB();
  const filter = {
    "referral.referrerUserId": { $ne: null },
    ...(status ? { "referral.status": status } : {}),
  };
  const [totals, total] = await Promise.all([
    getReferralTotals(),
    User.countDocuments(filter),
  ]);
  const pages = Math.max(1, Math.ceil(total / 20));
  const page = Math.min(referralPage(sp.page), pages);
  const people = await User.find(filter)
    .select("name email emailVerified status authProviders createdAt referral")
    .sort({ createdAt: -1 })
    .skip((page - 1) * 20)
    .limit(20)
    .lean()
    .exec();
  const referrers = await User.find({
    _id: { $in: people.map((person) => person.referral!.referrerUserId) },
  })
    .select("name email emailVerified status")
    .lean()
    .exec();
  const referrerById = new Map(
    referrers.map((person) => [String(person._id), person]),
  );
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
    <div className="mx-auto grid max-w-5xl gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Referrals</h1>
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
          Review the referred person’s profile, approve genuine accounts and
          record manual payments of {formatNaira(REFERRAL_REWARD_NAIRA)} per
          referral.
        </p>
      </div>
      <ReferralSummary totals={totals} />
      <nav aria-label="Filter referrals" className="flex flex-wrap gap-2">
        {([undefined, ...REFERRAL_STATUSES] as const).map((item) => (
          <Link
            key={item ?? "all"}
            aria-current={status === item ? "page" : undefined}
            href={item ? `/admin/referrals?status=${item}` : "/admin/referrals"}
            className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${status === item ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}
          >
            {item ? REFERRAL_LABELS[item] : "All referrals"} (
            {item ? totals[item] : totals.total})
          </Link>
        ))}
      </nav>
      {people.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8">
          <h2 className="font-medium">
            No {status ? REFERRAL_LABELS[status].toLowerCase() : ""} referrals
            yet
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Referrals appear when a new member enters an existing member’s email
            at sign-up.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {people.map((person) => {
            const referral = person.referral!;
            const photos = referralPhotoRequirements(
              professionalByUserId.get(String(person._id)),
            );
            const referrer = referrerById.get(String(referral.referrerUserId));
            const eligible = Boolean(
              person.emailVerified &&
              person.status === "active" &&
              referrer?.emailVerified &&
              referrer.status === "active",
            );
            return (
              <article
                key={String(person._id)}
                className="grid gap-4 rounded-xl border bg-card p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <ReferralStatusBadge status={referral.status} />
                  <span className="font-semibold tabular-nums">
                    {formatNaira(
                      referral.status === "rejected" ||
                        (referral.status === "approved" && !photos.complete)
                        ? 0
                        : referral.amountNaira,
                    )}
                  </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0">
                    <p className="text-muted-foreground text-xs">
                      Referred person
                    </p>
                    <Link
                      className="mt-1 inline-block font-semibold underline underline-offset-4"
                      href={`/admin/users/${person._id}`}
                    >
                      {person.name || "View account profile"}
                    </Link>
                    <p className="text-muted-foreground break-all text-sm">
                      {person.email}
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {person.emailVerified
                        ? "Email verified"
                        : "Email unverified"}{" "}
                      · {person.status} · {person.authProviders.join(", ")}
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      Joined{" "}
                      {new Date(person.createdAt).toLocaleDateString("en-NG")}
                    </p>
                    <Link
                      className="mt-2 inline-block text-sm underline underline-offset-4"
                      href={`/admin/users/${person._id}`}
                    >
                      Review profile
                    </Link>
                  </div>
                  <div className="min-w-0">
                    <p className="text-muted-foreground text-xs">
                      Referrer · payment recipient
                    </p>
                    {referrer ? (
                      <>
                        <Link
                          className="mt-1 inline-block font-semibold underline underline-offset-4"
                          href={`/admin/users/${referrer._id}`}
                        >
                          {referrer.name || "View referrer"}
                        </Link>
                        <p className="text-muted-foreground break-all text-sm">
                          {referrer.email}
                        </p>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {referrer.status} ·{" "}
                          {referrer.emailVerified
                            ? "Email verified"
                            : "Email unverified"}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-sm">Account unavailable</p>
                    )}
                  </div>
                </div>
                {referral.rejectionReason ? (
                  <p className="text-destructive text-sm">
                    Rejection reason: {referral.rejectionReason}
                  </p>
                ) : null}
                {referral.paidAt ? (
                  <p className="text-muted-foreground text-sm">
                    Paid {new Date(referral.paidAt).toLocaleString("en-NG")}
                    {referral.paymentReference
                      ? ` · ${referral.paymentReference}`
                      : ""}
                  </p>
                ) : null}
                <ReferralActions
                  userId={String(person._id)}
                  status={referral.status}
                  amountNaira={referral.amountNaira}
                  eligible={eligible}
                  photos={photos}
                />
              </article>
            );
          })}
        </div>
      )}
      {total > 0 ? (
        <ReferralPagination
          path="/admin/referrals"
          page={page}
          pages={pages}
          status={status}
        />
      ) : null}
    </div>
  );
}
