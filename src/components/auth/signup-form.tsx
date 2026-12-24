"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { authLink, wantsListing } from "@/lib/auth/return-path";
import { BriefcaseBusiness, Search, Eye, EyeOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { GoogleButton } from "@/components/auth/google-button";
import { Field, fieldA11y } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/lib/constants";
import {
  registerSchema,
  type RegisterInput,
  type RegisterOutput,
} from "@/lib/validation/auth";

export function SignupForm({
  role,
  googleEnabled,
  next,
}: {
  role: "customer" | "artisan";
  googleEnabled: boolean;
  next?: string;
}) {
  const router = useRouter();
  const [intent, setIntent] = useState(role);
  const isArtisan = intent === "artisan";
  const destination = isArtisan
    ? ROUTES.listYourServices
    : wantsListing(next)
      ? ROUTES.account
      : (next ?? ROUTES.account);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    getValues,
    trigger,
  } = useForm<RegisterInput, unknown, RegisterOutput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role,
      name: "",
      email: "",
      password: "",
      website: "",
      referrerEmail: "",
    },
  });

  async function onSubmit(values: RegisterOutput) {
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, role: intent }),
      });

      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        // Field-level errors come back keyed by field name.
        if (body.details && typeof body.details === "object") {
          for (const [field, message] of Object.entries(
            body.details as Record<string, string>,
          )) {
            setError(field as keyof RegisterInput, { message });
          }
        }
        toast.error(body.error ?? "We couldn't create your account.");
        return;
      }

      const params = new URLSearchParams({ email: values.email });
      params.set("next", destination);
      router.push(`${ROUTES.verifyEmail}?${params.toString()}`);
    } catch {
      toast.error("Network problem. Check your connection and try again.");
    }
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-3 text-center">
        <h1 className="text-2xl font-bold tracking-tight">
          Create your account
        </h1>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="mb-2 w-full text-sm font-medium">
            What would you like to do?
          </legend>
          {(
            [
              ["customer", "Hire someone", Search],
              ["artisan", "List my services", BriefcaseBusiness],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={intent === id}
              disabled={isSubmitting}
              onClick={() => setIntent(id)}
              className={
                intent === id
                  ? "bg-primary text-primary-foreground grid justify-items-center gap-1 rounded-xl border border-primary px-2 py-3 text-sm font-semibold"
                  : "hover:bg-accent grid justify-items-center gap-1 rounded-xl border px-2 py-3 text-sm font-semibold"
              }
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </button>
          ))}
        </fieldset>
        <p
          aria-live="polite"
          className="text-muted-foreground text-sm text-balance"
        >
          {isArtisan
            ? "Create your free account, fill in your listing and send it to Fixxam for review."
            : "Find professionals and unlock their contact details for free."}
        </p>
      </div>

      <Field
        id="referrerEmail"
        label="Who referred you? (optional)"
        error={errors.referrerEmail?.message}
        hint="Enter their Fixxam email before continuing with Google or email. They can earn ₦500 after approval and see your name and referral status."
      >
        <Input
          {...fieldA11y("referrerEmail", errors.referrerEmail?.message, true)}
          {...register("referrerEmail")}
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="Their Fixxam email address"
          disabled={isSubmitting}
        />
      </Field>

      {googleEnabled ? (
        <>
          <GoogleButton
            next={destination}
            beforeSignIn={async () => {
              if (!(await trigger("referrerEmail"))) return false;
              const response = await fetch("/api/auth/google-signup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  role: intent,
                  referrerEmail: getValues("referrerEmail"),
                }),
              });
              const body = await response.json().catch(() => ({}));
              if (!response.ok) {
                if (body.details?.referrerEmail)
                  setError("referrerEmail", {
                    message: body.details.referrerEmail,
                  });
                toast.error(
                  body.error ?? "We couldn't prepare your Google sign-up.",
                );
                return false;
              }
              return true;
            }}
          />
          <div className="relative text-center">
            <span className="bg-background text-muted-foreground relative z-10 px-3 text-xs uppercase">
              or
            </span>
            <span className="bg-border absolute inset-x-0 top-1/2 h-px" />
          </div>
        </>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
        {/* Honeypot — hidden from people, irresistible to naive bots. */}
        <div className="hidden" aria-hidden>
          <label htmlFor="website">Website</label>
          <input
            id="website"
            tabIndex={-1}
            autoComplete="off"
            {...register("website")}
          />
        </div>

        <Field
          id="name"
          label="Full name"
          error={errors.name?.message}
          required
        >
          <Input
            {...fieldA11y("name", errors.name?.message)}
            {...register("name")}
            autoComplete="name"
            placeholder="Emeka Okafor"
          />
        </Field>

        <Field
          id="email"
          label="Email address"
          error={errors.email?.message}
          required
        >
          <Input
            {...fieldA11y("email", errors.email?.message)}
            {...register("email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
          />
        </Field>

        <Field
          id="password"
          label="Password"
          error={errors.password?.message}
          hint="At least 8 characters."
          required
        >
          <div className="relative">
            <Input
              {...fieldA11y("password", errors.password?.message, true)}
              {...register("password")}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-10 items-center justify-center"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </Field>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Creating account…
            </>
          ) : isArtisan ? (
            "Continue to email verification"
          ) : (
            "Create account"
          )}
        </Button>
      </form>

      <p className="text-muted-foreground text-center text-sm">
        Already have an account?{" "}
        <Link
          href={authLink(ROUTES.login, destination)}
          className="text-foreground font-medium underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
