import { BRAND } from "@/lib/brand";
import { SITE } from "@/lib/constants";
import { cn } from "@/lib/utils";
import localFont from "next/font/local";

const wordmark = localFont({
  src: "./fonts/nunito-wordmark-900.woff2",
  weight: "900",
  style: "normal",
  display: "swap",
});

/** Two complementary forms: the approved "perfect fit" identity. */
export function LogoMark({ className, reversed = false }: {
  className?: string;
  reversed?: boolean;
}) {
  return (
    <svg viewBox={BRAND.viewBox} className={cn("size-8", className)}
      role="img" aria-label={SITE.name} fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d={BRAND.primaryPath} fill={reversed ? "#FFFFFF" : BRAND.navy} />
      <path d={BRAND.accentPath} fill={BRAND.gold} />
    </svg>
  );
}

export function Logo({ className, onDark = false, showTagline = false }: {
  className?: string;
  onDark?: boolean;
  showTagline?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="size-8 shrink-0" reversed={onDark} />
      <span className="inline-flex flex-col leading-none">
        <span className={cn(wordmark.className, "text-[1.5rem] font-black tracking-[-0.035em]",
          onDark ? "text-white" : "text-[#14304F]")}>
          {SITE.name}
        </span>
        {showTagline ? (
          <span className={cn("mt-1 text-[0.6875rem] font-medium italic",
            onDark ? "text-white/70" : "text-[#9B641D]")}>
            {SITE.tagline}
          </span>
        ) : null}
      </span>
    </span>
  );
}
