import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  badRequest,
  fail,
  notFound,
  ok,
  parseBody,
  serverError,
} from "@/lib/api";
import { recordAudit } from "@/lib/admin/audit";
import { authenticateRequest } from "@/lib/auth/session";
import { decideReferral, ReferralError } from "@/lib/referrals/service";

const schema = z
  .object({
    action: z.enum(["approve", "reject", "mark_paid"]),
    reason: z.string().trim().max(600).optional(),
    paymentReference: z.string().trim().max(160).optional(),
  })
  .refine((value) => value.action !== "reject" || Boolean(value.reason), {
    message: "Enter a rejection reason for the referrer.",
    path: ["reason"],
  });

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/admin/referrals/[id]">,
) {
  const auth = await authenticateRequest({ role: "admin" });
  if (!auth.ok) return fail(auth.status, "Admins only.", auth.reason);
  const { id } = await ctx.params;
  if (!/^[a-f\d]{24}$/i.test(id)) return notFound();
  const parsed = await parseBody(request, schema);
  if (!parsed.ok) return parsed.response;
  try {
    const result = await decideReferral(id, auth.user.id, parsed.data);
    await recordAudit({
      adminUserId: auth.user.id,
      action:
        parsed.data.action === "approve"
          ? "referral.approve"
          : parsed.data.action === "reject"
            ? "referral.reject"
            : "referral.mark_paid",
      targetType: "User",
      targetId: id,
      before: { referralStatus: result.before },
      after: { referralStatus: result.after, amountNaira: result.amountNaira },
      note: result.note,
      request,
    });
    return ok({ ok: true, status: result.after });
  } catch (error) {
    if (error instanceof ReferralError) return badRequest(error.message);
    console.error("[admin/referrals] failed", error);
    return serverError();
  }
}
