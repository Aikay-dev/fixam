import { LayoutDashboard, LogIn, Search, UserRound } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/brand/logo";
import { getSessionUser } from "@/lib/auth/session";
import { ROUTES, SITE } from "@/lib/constants";

export async function SiteHeader() {
  const user = await getSessionUser();
  const isArtisan = user?.roles?.includes("artisan");
  const isAdmin = user?.roles?.includes("admin");

  return (
    <header className="bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-2 sm:gap-3 sm:px-6">
        <Link href="/" className="shrink-0" aria-label={`${SITE.name} home`}>
          <Logo className="max-[350px]:[&>svg]:hidden" />
        </Link>

        <nav className="ml-4 hidden items-center gap-1 lg:flex">
          <Button asChild variant="ghost" size="sm">
            <Link href={ROUTES.directory}>Find a professional</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/how-it-works">How it works</Link>
          </Button>
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button asChild variant="ghost" size="icon" className="hidden min-[390px]:inline-flex lg:hidden">
            <Link href={ROUTES.directory} aria-label="Find a professional">
              <Search className="size-4" />
            </Link>
          </Button>

          {user ? (
            <Button asChild size="sm" className="px-2 sm:px-3">
              <Link href={isArtisan ? ROUTES.proProfile : ROUTES.listYourServices}>
                {isArtisan ? "My listing" : "List your services"}
              </Link>
            </Button>
          ) : null}
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Account menu">
                  <UserRound className="size-4" />
                  <span className="hidden max-w-24 truncate sm:inline">
                    {user.name?.split(" ")[0] ?? "Account"}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {isArtisan ? (
                  <DropdownMenuItem asChild>
                    <Link href={ROUTES.pro}>
                      <LayoutDashboard className="size-4" />
                      Professional dashboard
                    </Link>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem asChild>
                    <Link href={ROUTES.listYourServices}>List your services</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href={ROUTES.accountContacts}>My contacts</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={ROUTES.account}>Account</Link>
                </DropdownMenuItem>
                {isAdmin ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href={ROUTES.admin}>Admin</Link>
                    </DropdownMenuItem>
                  </>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/api/auth/signout">Sign out</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href={ROUTES.login} aria-label="Sign in">
                  <LogIn className="size-4" />
                  <span className="hidden sm:inline">Sign in</span>
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href={ROUTES.listYourServices}>
                  List your services
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
