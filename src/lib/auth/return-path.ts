import { ROUTES } from "@/lib/constants";

/** Preserve the page someone came from across signup, verification and login. */
export function returnPath(value: unknown): string | undefined {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//")
  )
    return;
  const base = "https://fixam.invalid";
  try {
    const url = new URL(value, base);
    if (url.origin === base && !url.pathname.startsWith("//")) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    return;
  }
}

export function wantsListing(path?: string) {
  return (
    path === ROUTES.listYourServices ||
    path === ROUTES.pro ||
    path?.startsWith("/pro/") === true
  );
}

export function authLink(page: string, next?: string) {
  return next ? page + "?next=" + encodeURIComponent(next) : page;
}
