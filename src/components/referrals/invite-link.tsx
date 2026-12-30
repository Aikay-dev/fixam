"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ReferralInviteLink({
  url,
  disabled,
}: {
  url: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="mt-4 grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        Your personal invite link
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
          className="min-w-0 flex-1"
        />
        <Button
          type="button"
          disabled={disabled}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setError("");
            } catch {
              setError("Select and copy the link above to share it.");
            }
          }}
        >
          {copied ? "Link copied" : "Copy invite link"}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        People who sign up through this link are automatically referred by you.
        It works with email and Google.
      </p>
      <p aria-live="polite" className="text-sm">
        {error || (copied ? "Your link is ready to share." : "")}
      </p>
    </div>
  );
}
