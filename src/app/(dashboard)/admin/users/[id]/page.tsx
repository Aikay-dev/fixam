import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReferralActions } from "@/components/admin/referral-actions";
import { ReferralStatusBadge } from "@/components/referrals/status";
import { requireAdmin } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { formatNaira } from "@/lib/referrals/shared";
import { ArtisanProfile } from "@/models/artisan-profile";
import { Category } from "@/models/category";
import { State, Lga } from "@/models/location";
import { User } from "@/models/user";
import { referralPhotoRequirements } from "@/lib/referrals/photos";

export const metadata: Metadata = {
  title: "Account profile",
  robots: { index: false, follow: false },
};

export default async function AdminUserProfile(
  props: PageProps<"/admin/users/[id]">,
) {
  await requireAdmin("/admin/users");
  const { id } = await props.params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  await connectDB();
  const [person, profile] = await Promise.all([
    User.findById(id)
      .select(
        "name email phone emailVerified status roles authProviders createdAt lastLoginAt referral",
      )
      .lean()
      .exec(),
    ArtisanProfile.findOne({ userId: id }).lean().exec(),
  ]);
  if (!person) notFound();
  const [referrer, categories, state, lga] = await Promise.all([
    person.referral
      ? User.findById(person.referral.referrerUserId)
          .select("name email status emailVerified")
          .lean()
          .exec()
      : null,
    profile
      ? Category.find({
          _id: { $in: profile.trades.map((trade) => trade.categoryId) },
        })
          .select("name")
          .lean()
          .exec()
      : [],
    profile?.location?.stateId
      ? State.findById(profile.location.stateId).select("name").lean().exec()
      : null,
    profile?.location?.lgaId
      ? Lga.findById(profile.location.lgaId).select("name").lean().exec()
      : null,
  ]);
  const reviewers = await User.find({
    _id: {
      $in: person.referral?.history.map((entry) => entry.adminUserId) ?? [],
    },
  })
    .select("name email")
    .lean()
    .exec();
  const reviewerById = new Map(
    reviewers.map((user) => [String(user._id), user.name || user.email]),
  );
  const details = [
    ["Email", person.email],
    ["Phone", person.phone || profile?.phone || "Not provided"],
    ["Account status", person.status],
    [
      "Email verification",
      person.emailVerified
        ? `Verified ${new Date(person.emailVerified).toLocaleDateString("en-NG")}`
        : "Unverified",
    ],
    ["Roles", person.roles.join(", ")],
    ["Sign-up methods", person.authProviders.join(", ")],
    ["Joined", new Date(person.createdAt).toLocaleString("en-NG")],
    [
      "Last sign-in",
      person.lastLoginAt
        ? new Date(person.lastLoginAt).toLocaleString("en-NG")
        : "Not yet signed in",
    ],
  ];
  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <Link
        href="/admin/referrals"
        className="text-muted-foreground text-sm underline underline-offset-4"
      >
        Back to referrals
      </Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {person.name || "Account profile"}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Private account details for admin review.
        </p>
      </div>
      <dl className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
        {details.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="mt-1 break-words text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {person.referral ? (
        <section className="grid gap-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Referral review</h2>
            <ReferralStatusBadge status={person.referral.status} />
          </div>
          <p className="text-sm">
            Referred by{" "}
            {referrer ? (
              <Link
                className="underline underline-offset-4"
                href={`/admin/users/${referrer._id}`}
              >
                {referrer.name || referrer.email} · {referrer.email}
              </Link>
            ) : (
              "an unavailable account"
            )}
            . Reward: {formatNaira(person.referral.amountNaira)}.
          </p>
          {person.referral.rejectionReason ? (
            <p className="text-destructive text-sm">
              Reason: {person.referral.rejectionReason}
            </p>
          ) : null}
          {person.referral.paidAt ? (
            <p className="text-sm">
              Payment recorded{" "}
              {new Date(person.referral.paidAt).toLocaleString("en-NG")}
              {person.referral.paymentReference
                ? ` · ${person.referral.paymentReference}`
                : ""}
            </p>
          ) : null}
          <ReferralActions
            userId={id}
            status={person.referral.status}
            amountNaira={person.referral.amountNaira}
            photos={referralPhotoRequirements(profile)}
            eligible={Boolean(
              person.emailVerified &&
              person.status === "active" &&
              referrer?.emailVerified &&
              referrer.status === "active",
            )}
          />
          {person.referral.history.length ? (
            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold">Decision history</h3>
              <ul className="mt-2 grid gap-2 text-sm">
                {person.referral.history.map((entry, index) => (
                  <li key={index}>
                    {entry.from} → {entry.to} ·{" "}
                    {reviewerById.get(String(entry.adminUserId)) || "Admin"} ·{" "}
                    {new Date(entry.at).toLocaleString("en-NG")}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
      <section className="grid gap-4 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Professional profile</h2>
        {profile ? (
          <>
            <div>
              <h3 className="font-medium">{profile.displayName}</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                {profile.status.replaceAll("_", " ")} ·{" "}
                {profile.isVerified ? "Verified professional" : "Not verified"}
              </p>
            </div>
            {profile.bio ? (
              <p className="whitespace-pre-line text-sm leading-relaxed">
                {profile.bio}
              </p>
            ) : (
              <p className="text-muted-foreground text-sm">No bio provided.</p>
            )}
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Trades</dt>
                <dd>
                  {categories.map((category) => category.name).join(", ") ||
                    "None provided"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Location</dt>
                <dd>
                  {[profile.location?.areaText, lga?.name, state?.name]
                    .filter(Boolean)
                    .join(", ") || "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Experience</dt>
                <dd>{profile.yearsExperience} years</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Contact</dt>
                <dd>{profile.phone || "Not provided"}</dd>
              </div>
            </dl>
            {profile.avatar?.url ? (
              <Image
                src={profile.avatar.url}
                alt={`${profile.displayName} profile photo`}
                width={160}
                height={160}
                className="size-32 rounded-xl object-cover"
              />
            ) : null}
            {profile.portfolio.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {profile.portfolio.map((photo) => (
                  <a
                    href={photo.url}
                    target="_blank"
                    rel="noreferrer"
                    key={photo.publicId}
                  >
                    <Image
                      src={photo.url}
                      alt={photo.caption || "Portfolio photo"}
                      width={280}
                      height={210}
                      className="aspect-[4/3] w-full rounded-lg object-cover"
                    />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">
                No portfolio photos yet.
              </p>
            )}
            {profile.credentials.length ? (
              <ul className="grid gap-2 text-sm">
                {profile.credentials.map((credential, index) => (
                  <li key={index}>
                    {credential.title} ·{" "}
                    {credential.verifiedByAdmin
                      ? "Verified by admin"
                      : "Unverified"}
                    {credential.fileUrl ? (
                      <>
                        {" "}
                        ·{" "}
                        <a
                          className="underline"
                          href={credential.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View document
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {profile.status === "approved" ? (
              <Link
                href={`/professionals/${profile.slug}`}
                className="text-sm underline underline-offset-4"
              >
                View public profile
              </Link>
            ) : null}
          </>
        ) : (
          <p className="text-muted-foreground text-sm">
            This member has no professional listing. Use their account details
            above to review the referral.
          </p>
        )}
      </section>
    </div>
  );
}
