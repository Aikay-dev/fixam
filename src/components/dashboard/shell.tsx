"use client";

import { House, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { MobileNavigation } from "@/components/navigation/mobile-navigation";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SITE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  /** Small count badge, e.g. pending approvals. */
  badge?: number;
};

/**
 * Shared dashboard chrome for /pro, /account and /admin.
 *
 * Below `lg`, primary destinations stay in reach in a bottom bar. The remaining
 * pages are available in the keyboard-accessible slide-over menu.
 */
export function DashboardShell({
  nav,
  title,
  homeHref,
  mobilePrimary,
  children,
}: {
  nav: NavItem[];
  title: string;
  homeHref: string;
  mobilePrimary: { href: string; label: string };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href ||
    (href !== "/" && href !== homeHref && pathname.startsWith(`${href}/`));

  const home: NavItem = {
    href: "/",
    label: "Home",
    icon: <House className="size-4" />,
  };
  const primary = nav.find((item) => item.href === mobilePrimary.href);
  const referral = nav.find((item) => item.href.endsWith("/referrals"));
  const mobileLinks = [home, nav[0], primary, referral].filter(
    (item): item is NavItem => Boolean(item),
  );
  const extraPageActive =
    !mobileLinks.some((item) => isActive(item.href)) &&
    nav.some((item) => isActive(item.href));

  const navList = (
    <nav aria-label={`${title} navigation`} className="grid gap-1">
      {[home, ...nav].map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setOpen(false)}
          aria-current={isActive(item.href) ? "page" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
            isActive(item.href)
              ? "bg-sidebar-accent text-sidebar-accent-foreground"
              : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
          )}
        >
          <span className="shrink-0">{item.icon}</span>
          <span className="flex-1">{item.label}</span>
          {item.badge ? (
            <span className="bg-sidebar-primary text-sidebar-primary-foreground rounded-full px-2 py-0.5 text-xs font-semibold">
              {item.badge > 99 ? "99+" : item.badge}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <div className="flex min-h-svh">
        {/* Desktop sidebar */}
        <aside className="bg-sidebar border-sidebar-border hidden w-64 shrink-0 flex-col border-r lg:flex">
          <div className="border-sidebar-border border-b px-5 py-5">
            <Link href="/" className="block" aria-label={`${SITE.name} home`}>
              <Logo onDark />
            </Link>
            <span className="text-sidebar-foreground/60 mt-1 block text-xs">
              {title}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-3">{navList}</div>
        </aside>

        {/* Mobile slide-over */}
        <SheetContent
          side="left"
          className="w-72 gap-0 border-sidebar-border bg-sidebar text-sidebar-foreground pb-[env(safe-area-inset-bottom)]"
        >
          <SheetHeader className="border-sidebar-border border-b px-5 py-5">
            <Logo onDark />
            <SheetTitle className="mt-1 text-xs font-normal text-sidebar-foreground/75">
              {title}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Navigate your dashboard or return to the Fixxam homepage.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-3">{navList}</div>
        </SheetContent>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="bg-background/95 supports-[backdrop-filter]:bg-background/70 sticky top-0 z-30 flex items-center gap-3 border-b px-4 py-3 backdrop-blur lg:hidden">
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="size-5" />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <span className="font-semibold">{title}</span>
          </header>

          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
          <MobileNavigation
            items={[
              ...mobileLinks.map((item) => ({
                href: item.href,
                label:
                  item.href === mobilePrimary.href
                    ? mobilePrimary.label
                    : item.label === "My referrals"
                      ? "Referrals"
                      : item.label,
                icon: item.icon,
                badge: item.badge,
                active: isActive(item.href),
              })),
              {
                label: "Menu",
                icon: <Menu />,
                onSelect: () => setOpen(true),
                expanded: open,
                active: open || extraPageActive,
              },
            ]}
          />
        </div>
      </div>
    </Sheet>
  );
}
