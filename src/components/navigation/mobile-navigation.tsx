"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type MobileNavItem = {
  label: string;
  icon: ReactNode;
  active?: boolean;
  badge?: number;
} & (
  | { href: string; onSelect?: never; expanded?: never }
  | { href?: never; onSelect: () => void; expanded: boolean }
);

/** Shared touch targets and safe-area spacing for public and dashboard tabs. */
export function MobileNavigation({ items }: { items: MobileNavItem[] }) {
  return (
    <>
      <div
        aria-hidden="true"
        className="h-[calc(4.5rem+env(safe-area-inset-bottom))] shrink-0 lg:hidden"
      />
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden"
      >
        <div className="mx-auto flex h-18 max-w-xl items-stretch px-2">
          {items.map((item) => {
            const className = cn(
              "group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring active:bg-muted",
              item.active
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            );
            const content = (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors [&>svg]:size-5",
                    item.active
                      ? "bg-accent text-accent-foreground"
                      : "group-hover:bg-muted",
                  )}
                >
                  {item.icon}
                  {item.badge ? (
                    <span className="absolute -top-1 right-0 min-w-4 rounded-full bg-primary px-1 text-[9px] leading-4 text-primary-foreground">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate">{item.label}</span>
                {item.badge ? (
                  <span className="sr-only">{item.badge} pending</span>
                ) : null}
              </>
            );
            return item.href ? (
              <Link
                key={item.label}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={className}
              >
                {content}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                onClick={item.onSelect}
                aria-haspopup="dialog"
                aria-expanded={item.expanded}
                className={className}
              >
                {content}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
