import type { Metadata } from "next";
import { Phone, Search, Wrench } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { ROUTES } from "@/lib/constants";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/lead";
import { ReferralOverview } from "@/components/referrals/overview";
import { DashboardHeading } from "@/components/dashboard/heading";
import { ArtisanProfile } from "@/models/artisan-profile";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const user = await requireUser(ROUTES.account);

  await connectDB();
  const [contactCount, professional] = await Promise.all([
    Lead.countDocuments({ customerUserId: user.id }),
    ArtisanProfile.findOne({ userId: user.id })
      .select("avatar.url")
      .lean()
      .exec(),
  ]);

  const isArtisan = user.roles?.includes("artisan");

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <DashboardHeading
        name={user.name || "Your account"}
        title={`Hi ${user.name?.split(" ")[0] || "there"}`}
        image={professional?.avatar?.url || user.image}
        description={user.email ?? ""}
      />

      <ReferralOverview userId={user.id} href="/account/referrals" />

      <Card className="border-primary/20 bg-accent/30">
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Wrench className="text-primary mt-1 size-5 shrink-0" />
            <div>
              <h2 className="font-semibold">
                {isArtisan
                  ? "Your professional listing"
                  : "Do you offer a service?"}
              </h2>
              <p className="text-muted-foreground text-sm">
                {isArtisan
                  ? "Edit your profile or check your application status."
                  : "Create a free listing with this account."}
              </p>
            </div>
          </div>
          <Button asChild className="w-full sm:w-auto">
            <Link
              href={isArtisan ? ROUTES.proProfile : ROUTES.listYourServices}
            >
              {isArtisan ? "My listing" : "List your services"}
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Phone className="size-4" />
              Professionals contacted
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {contactCount}
            </p>
            {contactCount > 0 ? (
              <Button asChild variant="link" className="mt-1 h-auto p-0">
                <Link href={ROUTES.accountContacts}>See them</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-3 pt-6">
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Search className="size-4" />
              Need something done?
            </div>
            <Button asChild size="sm" className="justify-self-start">
              <Link href={ROUTES.directory}>Find a professional</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
