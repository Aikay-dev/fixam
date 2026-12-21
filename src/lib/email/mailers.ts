import ArtisanNewReview from "@/emails/artisan-new-review";
import ArtisanProfileApproved from "@/emails/artisan-profile-approved";
import ArtisanProfileRejected from "@/emails/artisan-profile-rejected";
import ArtisanProfileSubmitted from "@/emails/artisan-profile-submitted";
import LeadNumberViewed from "@/emails/lead-number-viewed";
import PasswordReset from "@/emails/password-reset";
import VerifyEmailOtp from "@/emails/verify-email-otp";
import WelcomeArtisan from "@/emails/welcome-artisan";
import WelcomeCustomer from "@/emails/welcome-customer";
import { OTP_TTL_MINUTES, ROUTES } from "@/lib/constants";
import { clientEnv } from "@/lib/env";
import { sendEmail, queueEmail } from "@/lib/email/send";

const site = clientEnv.NEXT_PUBLIC_SITE_URL;

const url = (path: string) => `${site}${path}`;

type Recipient = { userId: string; email: string; name?: string };

/**
 * Verification code. Awaited rather than queued — the signup screen tells the
 * user to check their inbox, so a send failure needs to surface immediately
 * rather than stranding them on a "check your email" page forever.
 */
export function sendVerificationEmail(user: Recipient, code: string) {
  return sendEmail({
    userId: user.userId,
    to: user.email,
    subject: `${code} is your Fixxam verification code`,
    type: "verify-email-otp",
    react: VerifyEmailOtp({
      name: user.name,
      code,
      expiresInMinutes: OTP_TTL_MINUTES,
    }),
    payload: { expiresInMinutes: OTP_TTL_MINUTES },
  });
}

export function sendPasswordResetEmail(user: Recipient, code: string) {
  return sendEmail({
    userId: user.userId,
    to: user.email,
    subject: `${code} is your Fixxam password reset code`,
    type: "password-reset",
    react: PasswordReset({
      name: user.name,
      code,
      expiresInMinutes: OTP_TTL_MINUTES,
    }),
    payload: { expiresInMinutes: OTP_TTL_MINUTES },
  });
}

/** Welcome mails are queued — they must never delay the verify redirect. */
export function sendWelcomeCustomerEmail(user: Recipient) {
  queueEmail({
    userId: user.userId,
    to: user.email,
    subject: "Welcome to Fixxam — find a trusted artisan near you",
    type: "welcome-customer",
    react: WelcomeCustomer({
      name: user.name,
      browseUrl: url(ROUTES.directory),
    }),
  });
}

/**
 * ⭐ Lead alert. Queued, never awaited — the customer must get the phone
 * number immediately regardless of how slow the mail provider is.
 */
export function sendLeadAlertEmail(
  user: Recipient & {
    customerFirstName: string;
    categoryName: string;
    areaName?: string;
  },
) {
  queueEmail({
    userId: user.userId,
    to: user.email,
    subject: `${user.customerFirstName} just took your number on Fixxam`,
    type: "lead-number-viewed",
    react: LeadNumberViewed({
      artisanName: user.name ?? "there",
      customerFirstName: user.customerFirstName,
      categoryName: user.categoryName,
      areaName: user.areaName,
      leadsUrl: url(ROUTES.proLeads),
    }),
    payload: {
      categoryName: user.categoryName,
      areaName: user.areaName,
    },
  });
}

export function sendProfileApprovedEmail(
  user: Recipient & { slug: string },
) {
  queueEmail({
    userId: user.userId,
    to: user.email,
    subject: "You're live on Fixxam 🎉",
    type: "artisan-profile-approved",
    react: ArtisanProfileApproved({
      name: user.name,
      profileUrl: url(ROUTES.professional(user.slug)),
      dashboardUrl: url(ROUTES.pro),
    }),
  });
}

export function sendProfileRejectedEmail(
  user: Recipient & { reason: string },
) {
  queueEmail({
    userId: user.userId,
    to: user.email,
    subject: "Your Fixxam profile needs one change",
    type: "artisan-profile-rejected",
    react: ArtisanProfileRejected({
      name: user.name,
      reason: user.reason,
      editUrl: url(ROUTES.proProfile),
    }),
    payload: { reason: user.reason },
  });
}

export function sendProfileSubmittedEmail(user: Recipient) {
  queueEmail({
    userId: user.userId,
    to: user.email,
    subject: "We've got your Fixxam profile",
    type: "artisan-profile-submitted",
    react: ArtisanProfileSubmitted({ name: user.name }),
  });
}

export function sendNewReviewEmail(
  user: Recipient & { reviewerFirstName: string; rating: number; body: string },
) {
  queueEmail({
    userId: user.userId,
    to: user.email,
    subject: `${user.reviewerFirstName} left you a ${user.rating}-star review`,
    type: "artisan-new-review",
    react: ArtisanNewReview({
      artisanName: user.name ?? "there",
      reviewerFirstName: user.reviewerFirstName,
      rating: user.rating,
      body: user.body,
      reviewsUrl: url(ROUTES.proReviews),
    }),
    payload: { rating: user.rating },
  });
}

export function sendWelcomeArtisanEmail(user: Recipient) {
  queueEmail({
    userId: user.userId,
    to: user.email,
    subject: "Welcome to Fixxam — let's set up your profile",
    type: "welcome-artisan",
    react: WelcomeArtisan({
      name: user.name,
      profileUrl: url(ROUTES.proProfile),
    }),
  });
}
