import { Badge } from "@/components/ui/badge";
import { REFERRAL_LABELS, type ReferralStatus } from "@/lib/referrals/shared";

export function ReferralStatusBadge({ status }: { status: ReferralStatus }) {
  return (
    <Badge
      variant={
        status === "rejected"
          ? "destructive"
          : status === "paid"
            ? "default"
            : "secondary"
      }
    >
      {REFERRAL_LABELS[status]}
    </Badge>
  );
}
