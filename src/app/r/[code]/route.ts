import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { resolveReferrerCode } from "@/lib/referrals/service";
import { REFERRAL_LINK_COOKIE } from "@/lib/referrals/shared";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/r/[code]">,
) {
  const { code } = await ctx.params;
  const referral = await resolveReferrerCode(code);
  // An expired/disabled link should never prevent someone joining Fixxam.
  const user = await getSessionUser();
  const response = NextResponse.redirect(
    new URL(user ? "/account/referrals" : "/signup", request.url),
  );
  response.headers.set("Cache-Control", "no-store, private");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (referral)
    response.cookies.set(REFERRAL_LINK_COOKIE, code, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
  return response;
}
