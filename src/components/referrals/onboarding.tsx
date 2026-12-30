"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldA11y } from "@/components/forms/field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  REFERRAL_LABELS,
  type ReferralOnboardingState,
} from "@/lib/referrals/shared";
import { ReferralPhotoChecklist } from "./photo-requirements";

const ReferralContext = createContext<{
  state: ReferralOnboardingState | null;
  refresh: (showPrompt?: boolean) => Promise<void>;
  openPrompt: () => void;
} | null>(null);

export function useReferralOnboarding() {
  const context = useContext(ReferralContext);
  if (!context)
    throw new Error("Referral onboarding must be inside Providers.");
  return context;
}

async function readState(): Promise<ReferralOnboardingState> {
  const response = await fetch("/api/me/referral", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load referral details.");
  return response.json();
}

async function loadState() {
  let next = await readState();
  if (next.canClaim && next.hasInviteLink) {
    const applied = await fetch("/api/me/referral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim_link" }),
    });
    // Another tab may already have applied this link. Reload authoritative
    // state instead of reporting a failure for an attribution that succeeded.
    next = applied.ok ? await applied.json() : await readState();
  }
  return next;
}

export function ReferralOnboarding({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<ReferralOnboardingState | null>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestVersion = useRef(0);
  const state =
    status === "authenticated" && data?.userId === session.user.id
      ? data
      : null;

  const refresh = useCallback(async (showPrompt = false) => {
    const version = ++requestVersion.current;
    const next = await loadState();
    if (version !== requestVersion.current) return;
    setData(next);
    if (showPrompt && next.shouldPrompt) setOpen(true);
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    const version = ++requestVersion.current;
    void loadState()
      .then((next) => {
        if (!active || version !== requestVersion.current) return;
        setData(next);
        if (next.shouldPrompt) setOpen(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [status, session?.user.id]);

  async function submit(action: "claim_email" | "dismiss") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/me/referral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "claim_email" ? { email } : {}),
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409 || response.status === 410) await refresh();
        throw new Error(
          body.error ?? "Could not save your referral. Please try again.",
        );
      }
      requestVersion.current++;
      setData(body);
      if (action === "dismiss") setOpen(false);
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not save your referral. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ReferralContext.Provider
      value={{
        state,
        refresh,
        openPrompt: () => {
          setError("");
          setOpen(true);
        },
      }}
    >
      {children}
      <Dialog
        open={Boolean(open && state)}
        onOpenChange={(next) => {
          if (!next && !busy) void submit("dismiss");
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md"
          showCloseButton={!busy}
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          <DialogHeader>
            <p className="text-primary text-xs font-semibold uppercase tracking-wider">
              Welcome to Fixxam
            </p>
            <DialogTitle className="text-2xl font-bold tracking-tight leading-tight">
              {state?.referral
                ? "Your referral is saved"
                : state?.canClaim
                  ? "Who referred you?"
                  : "Your referral window has ended"}
            </DialogTitle>
            <DialogDescription className="leading-relaxed">
              {state?.referral
                ? "Thanks for letting us know who invited you. Fixxam will review the referral before paying their ₦500 reward."
                : state?.canClaim
                  ? "Help us thank the person who brought you here. Add their Fixxam email within 24 hours of signing up."
                  : "Referrers can only be added during the first 24 hours after sign-up."}
            </DialogDescription>
          </DialogHeader>
          {state?.referral ? (
            <div className="rounded-xl border bg-accent/30 p-4">
              <p className="font-semibold">{state.referral.name}</p>
              <p className="text-muted-foreground mt-1 text-sm">
                {REFERRAL_LABELS[state.referral.status]}
              </p>
              <div className="mt-3">
                <ReferralPhotoChecklist photos={state.referral.photos} />
              </div>
            </div>
          ) : null}
          {state?.canClaim ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit("claim_email");
              }}
              className="grid gap-4"
            >
              <Field
                id="welcome-referrer-email"
                label="Referrer’s Fixxam email"
                error={error || undefined}
                hint="They can see your name and referral status. You can only save one referrer."
              >
                <Input
                  {...fieldA11y(
                    "welcome-referrer-email",
                    error || undefined,
                    true,
                  )}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="Their email address"
                  maxLength={254}
                  required
                  disabled={busy}
                />
              </Field>
              <p className="text-muted-foreground text-xs">
                Add a referrer by{" "}
                {new Date(state.expiresAt).toLocaleString("en-NG", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
                .
              </p>
              <Button type="submit" disabled={busy || !email.trim()}>
                {busy ? "Saving…" : "Save referrer"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => void submit("dismiss")}
              >
                I’ll add it later
              </Button>
            </form>
          ) : (
            <>
              {error ? (
                <p role="alert" className="text-destructive text-sm">
                  {error}
                </p>
              ) : null}
              <Button disabled={busy} onClick={() => void submit("dismiss")}>
                {busy ? "Saving…" : "Continue"}
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </ReferralContext.Provider>
  );
}

export function ReferralClaimCard() {
  const { state, openPrompt } = useReferralOnboarding();
  if (state?.referral)
    return (
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-sm font-semibold">Your referrer</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {state.referral.name} · {REFERRAL_LABELS[state.referral.status]}
        </p>
        {state.referral.status !== "paid" &&
        state.referral.status !== "rejected" ? (
          <div className="mt-3 grid gap-2">
            <ReferralPhotoChecklist photos={state.referral.photos} />
            {!state.referral.photos.complete ? (
              <Link
                className="text-sm font-medium underline underline-offset-4"
                href="/list-your-services"
              >
                Add the required photos to my profile
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>
    );
  if (!state?.canClaim) return null;
  return (
    <section className="rounded-xl border border-primary/25 bg-accent/30 p-5">
      <h2 className="font-semibold">Did someone refer you?</h2>
      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
        You can still add their email until{" "}
        {new Date(state.expiresAt).toLocaleString("en-NG", {
          dateStyle: "medium",
          timeStyle: "short",
        })}
        . They could earn ₦500 after your referral is approved.
      </p>
      <Button className="mt-3" variant="outline" size="sm" onClick={openPrompt}>
        Add who referred me
      </Button>
    </section>
  );
}
