# Fixxam referrals

New members can enter an existing, active, email-verified member's email in
**Who referred you?** before signing up with email or Google. The field is
optional. Each account can have one referrer, fixed at account creation.
Existing accounts and signup retries never create another referral or change
the original referrer. Self-referrals are refused.

Every referral starts **Pending review**, with a fixed **₦500** reward.
Both customer and professional accounts can refer new members.

## Member dashboards

`/account/referrals` and `/pro/referrals` show the referred person's name,
masked email, join date, email verification, referral status and payment date.
Rejected referrals include the admin's rejection reason. Internal payment
references and admin account details are not shown to members.

The account and professional overview screens also show earnings:

- **Expected payment** = pending + approved unpaid rewards. Pending rewards
  are subject to review. The dashboard separates under-review and approved
  amounts.
- **Paid so far** = rewards an admin has recorded as paid.
- **Rejected** rewards contribute **₦0** to expected and paid totals.

## Admin workflow

Open **Admin → Referrals** (`/admin/referrals`). The list is paginated and can
be filtered by status. Click **Review profile** to open the referred account's
private admin profile (`/admin/users/[id]`), including professional details,
portfolio, credentials, email verification and signup method. Accounts without
a professional listing still have a reviewable account profile.

1. Review the person and their referrer to confirm the referral is genuine.
2. **Approve referral** after both accounts have active, verified emails.
3. Pay the referrer **₦500 manually** outside Fixxam.
4. Choose **Record payment**, optionally enter a payment reference, and confirm
   the payment has been made. This action records a payment only; it does not
   transfer funds.

Pending and approved unpaid referrals may instead be **Rejected**, with a
required reason visible to the referrer. Paid and rejected records are final;
the UI and API do not allow them to be paid again or silently reversed.

Review and payment writes use conditional updates. Their history, actor and
timestamp are saved atomically with the referral, and also written to the
existing admin audit log. Admin routes require both the admin role and the
existing email allowlist.

## Storage and Google signup

Attribution and referral history are embedded in the referred `User` document,
so account creation and attribution happen in one database write. No migration
or backfill of existing accounts is required. Additive indexes on referrer and
status support the dashboard queries; `npm run verify:indexes` can explicitly
build them after deployment.

Before redirecting to Google, the signup form validates the referral email and
saves the selected signup role and referrer in a short-lived HttpOnly,
SameSite=Lax cookie. The real OAuth callback consumes it and calls
`syncGoogleUser`. Attribution is applied only when creating a new account.
The login flow clears any cancelled signup context before starting Google
sign-in. Google remains responsible for authentication; referral context never
grants a session or admin access.

## Verification

```powershell
npm run test:referrals
npm run lint
npm run typecheck
npm run build
```

The referral suite starts its own local server on port 3017, uses a fresh
`fixxam_referral_test_*` database on the configured MongoDB server, disables
outbound emails and removes the isolated database on completion. It checks
real credential signup, Google preflight cookies and callback account writing,
repeat signup/login, self-referrals, admin authorization, verification gates,
concurrent payment recording, rejection totals, member privacy and admin
profile navigation. It does not automate a live Google account consent flow
or send a real payment.
