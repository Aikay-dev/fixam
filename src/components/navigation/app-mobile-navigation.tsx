"use client";

import { House, Search, Star, UserRound } from "lucide-react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";

import { MobileNavigation } from "@/components/navigation/mobile-navigation";
import { ROUTES } from "@/lib/constants";

export function AppMobileNavigation() {
  const pathname = usePathname();
  const { status, data: session } = useSession();
  const signedIn = status === "authenticated";
  const professional = session?.user.roles.includes("artisan");
  const accountHref = professional ? ROUTES.pro : ROUTES.account;
  const reviewsHref = professional ? ROUTES.proReviews : ROUTES.accountReviews;
  const reviewsActive =
    pathname === ROUTES.proReviews || pathname === ROUTES.accountReviews;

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
        {
          href: signedIn
            ? reviewsHref
            : `${ROUTES.login}?next=${encodeURIComponent(reviewsHref)}`,
          label: "Reviews",
          icon: <Star />,
          active: reviewsActive,
        },
        {
          href: signedIn ? accountHref : ROUTES.login,
          label: "Dashboard",
          icon: <UserRound />,
          active:
            !reviewsActive &&
            [ROUTES.account, ROUTES.pro, ROUTES.admin].some(
              (route) => pathname === route || pathname.startsWith(`${route}/`),
            ),
        },
      ]}
    />
  );
}
