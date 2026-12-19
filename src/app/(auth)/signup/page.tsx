import { returnPath, wantsListing } from "@/lib/auth/return-path";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignupForm } from "@/components/auth/signup-form";
import { getSessionUser } from "@/lib/auth/session";
import { ROUTES } from "@/lib/constants";
import { features } from "@/lib/env";

export const metadata: Metadata = {
  title: "Create your account",
  description:
    "Sign up free to see professional phone numbers and connect on WhatsApp.",
  robots: { index: false, follow: true },
};

export default async function SignupPage(props: PageProps<"/signup">) {
  const { role, next } = await props.searchParams;

  const user = await getSessionUser();

  if (user) {
    // Someone already signed in landing on professional signup wants to list
    // their services, not create a second account. Send them to the flow
    // that adds the role to the account they already have.
    if (role === "artisan") redirect(ROUTES.listYourServices);
    redirect(returnPath(next) ?? "/");
  }

  return (
    <SignupForm
      role={role === "artisan" || wantsListing(returnPath(next)) ? "artisan" : "customer"}
      googleEnabled={features.google}
      next={returnPath(next)}
    />
  );
}
