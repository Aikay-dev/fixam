"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNaira, type ReferralStatus } from "@/lib/referrals/shared";
import type { ReferralPhotoRequirements } from "@/lib/referrals/photos";
import { ReferralPhotoChecklist } from "@/components/referrals/photo-requirements";

export function ReferralActions({
  userId,
  status,
  amountNaira,
  eligible,
  photos,
}: {
  userId: string;
  status: ReferralStatus;
  amountNaira: number;
  eligible: boolean;
  photos: ReferralPhotoRequirements;
}) {
  const router = useRouter();
  const id = useId();
  const [mode, setMode] = useState<"reject" | "mark_paid" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(action: "approve" | "reject" | "mark_paid") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/referrals/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason: action === "reject" ? note : undefined,
          paymentReference: action === "mark_paid" ? note : undefined,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(body.error ?? "Could not update this referral.");
      setMode(null);
      setNote("");
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not update this referral.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (status === "paid" || status === "rejected") return null;

  return (
    <div className="grid gap-3 border-t pt-4">
      <ReferralPhotoChecklist photos={photos} />
      {!eligible ? (
        <p className="text-muted-foreground text-xs">
          Approval and payment require both accounts to be active with verified
          emails.
        </p>
      ) : null}
      {mode ? (
        <form
          className="grid max-w-lg gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(mode);
          }}
        >
          <label htmlFor={id} className="text-sm font-medium">
            {mode === "reject"
              ? "Rejection reason (visible to the referrer)"
              : "Payment reference or note (optional)"}
          </label>
          <Input
            id={id}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            required={mode === "reject"}
            maxLength={mode === "reject" ? 600 : 160}
            disabled={busy}
          />
          {mode === "mark_paid" ? (
            <p className="text-muted-foreground text-sm">
              Only confirm after manually sending {formatNaira(amountNaira)} to
              the referrer. This records the payment; it does not transfer
              money.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={
                busy ||
                (mode === "reject"
                  ? !note.trim()
                  : !eligible || !photos.complete)
              }
              variant={mode === "reject" ? "destructive" : "default"}
            >
              {busy
                ? "Saving…"
                : mode === "reject"
                  ? "Confirm rejection"
                  : `Confirm ${formatNaira(amountNaira)} paid`}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setMode(null);
                setNote("");
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {status === "pending" ? (
            <Button
              size="sm"
              disabled={busy || !eligible || !photos.complete}
              onClick={() => void submit("approve")}
            >
              {busy ? "Saving…" : "Approve referral"}
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={busy || !eligible || !photos.complete}
              onClick={() => {
                setMode("mark_paid");
                setError("");
              }}
            >
              Record payment
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setMode("reject");
              setError("");
            }}
          >
            Reject referral
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
