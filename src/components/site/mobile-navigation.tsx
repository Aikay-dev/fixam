"use client";

import { House, Search, UserRound, Users, Wrench } from "lucide-react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";

import { MobileNavigation } from "@/components/navigation/mobile-navigation";
import { ROUTES } from "@/lib/constants";

export function SiteMobileNavigation() {
  const pathname = usePathname();
  const { status, data: session } = useSession();
  const signedIn = status === "authenticated";
  const professional = session?.user.roles.includes("artisan");
  const accountHref = professional ? ROUTES.pro : ROUTES.account;

  return (
    <MobileNavigation
      items={[
        {
          href: ROUTES.home,
          label: "Home",
          icon: <House />,
          active: pathname === ROUTES.home,
        },
        {
          href: ROUTES.directory,
          label: "Find pros",
          icon: <Search />,
          active:
            pathname.startsWith(ROUTES.directory) ||
            pathname.startsWith("/services/"),
        },
        signedIn
          ? {
              href: `${accountHref}/referrals`,
              label: "Referrals",
              icon: <Users />,
            }
          : {
              href: ROUTES.listYourServices,
              label: "List services",
              icon: <Wrench />,
              active: pathname === ROUTES.listYourServices,
            },
        {
          href: signedIn ? accountHref : ROUTES.login,
          label: signedIn ? "Dashboard" : "Sign in",
          icon: <UserRound />,
        },
      ]}
    />
  );
}
