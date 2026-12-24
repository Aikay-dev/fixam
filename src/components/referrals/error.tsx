"use client";

import { Button } from "@/components/ui/button";

export function ReferralErrorState({ reset }: { reset: () => void }) {
  return (
    <div
      className="mx-auto grid max-w-xl justify-items-start gap-3 rounded-xl border p-6"
      role="alert"
    >
      <h2 className="font-semibold">We couldn’t load referrals</h2>
      <p className="text-muted-foreground text-sm">
        Your records are saved. Try loading this page again.
      </p>
      <Button onClick={reset} variant="outline">
        Try again
      </Button>
    </div>
  );
}
