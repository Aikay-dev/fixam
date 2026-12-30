# Fixxam referrals

New members see a **Who referred you?** pop-up immediately after signing up
with email or Google. They can enter an existing, active, email-verified
member's email, or choose **I'll add it later**. The account dashboard offers
**Add who referred me** until exactly 24 hours after account creation.
Dismissal is remembered across visits without closing the 24-hour window.

Each account can have one referrer, fixed once saved. The server enforces the
deadline using the account's original creation time; a new login or signup
retry never extends it. Self-referrals and attempts to replace an existing
referrer are refused. Paid/rejected referrals cannot be replaced either.

Every referral starts **Pending review**, with a fixed **₦500** reward.
Both customer and professional accounts can refer new members.

## Required photos

The **referred person** must complete a professional profile with a **profile
photo (DP)** and **at least three different work photos** before their referral
can be approved or paid. A Google account picture is not a substitute for the
professional profile's uploaded DP. Duplicate portfolio entries do not count
as separate work photos.

Attribution is still saved immediately, so the member can upload photos after
entering a referrer. The 24-hour limit applies to adding the referrer, not to
completing their photos. Missing photos leave the referral pending rather than
deleting the attribution.

The requirement is checked server-side for manual approval, automatic approval
and payment recording. Expected payment also checks the current photos: an
approved unpaid referral with missing photos contributes **₦0** until they are
restored. Payment history and already-paid totals are never rewritten when
photos are removed later. Restoring photos on an already-approved listing
automatically approves a pending referral once the other requirements are met.

Admin screens, the referrer's history and the referred member's profile editor
show photo progress and missing requirements. These conditions apply to
referral rewards; ordinary listing submission still uses its existing rules.

## Member dashboards

`/account/referrals` and `/pro/referrals` show the referred person's name,
masked email, join date, email verification, referral status and payment date.
Rejected referrals include the admin's rejection reason. Internal payment
references and admin account details are not shown to members.

The account and professional overview screens also show earnings:

- **Expected payment** = approved, unpaid rewards with the required photos only. Pending referrals
  appear separately as **Under review** and do not count toward expected payment.
- **Paid so far** = rewards an admin has recorded as paid.
- **Pending** and **rejected** rewards contribute **₦0** to expected and paid totals.

## Personal invite links

Members can copy their personal invite link from **My referrals**. Links use
`/r/[code]`, with a stable random code instead of an email address. Existing
members receive a code on demand; no user backfill is required.

Opening a valid link saves a seven-day HttpOnly, SameSite=Lax attribution
cookie and redirects to sign-up. New email and Google accounts automatically
receive that referrer and see a confirmation in the welcome pop-up. An active,
signed-in member who has no referrer can also use an invite link during their
first 24 hours. Links do not override a saved referral or credit older accounts.
Disabled/invalid links still let visitors join without an automatic referral.

## Admin workflow

Open **Admin → Referrals** (`/admin/referrals`). The list is paginated and can
be filtered by status. Click **Review profile** to open the referred account's
private admin profile (`/admin/users/[id]`), including professional details,
portfolio, credentials, email verification and signup method. Accounts without
a professional listing still have a reviewable account profile.

**Admin → Professionals** also shows **Referred by** on every professional's
card, with the referrer's name and email linking to their private admin account
profile. Professionals without an attribution show **None**.

1. Review the person and their referrer to confirm the referral is genuine.
2. Approving a professional on **Admin → Professionals** automatically approves
   their pending referral after both accounts have active, verified emails and
   the referred professional has uploaded a DP and three distinct work photos.
   No separate referral approval is needed for that professional. Referrals for
   accounts without a complete professional photo set remain ineligible.
   A referral added within the 24-hour window also uses an existing admin
   approval of that member's professional listing.
3. Pay the referrer **₦500 manually** outside Fixxam.
4. Choose **Record payment**, optionally enter a payment reference, and confirm
   the payment has been made. This action records a payment only; it does not
   transfer funds.

Pending and approved unpaid referrals may instead be **Rejected**, with a
required reason visible to the referrer. Paid and rejected records are final;
the UI and API do not allow them to be paid again or silently reversed.
Approving or reapproving a professional never revives a rejected referral or
creates another reward for a referral that has already been paid.

Review and payment writes use conditional updates. Their history, actor and
timestamp are saved atomically with the referral, and also written to the
existing admin audit log. Admin routes require both the admin role and the
existing email allowlist.

## Storage and Google signup

Attribution and referral history are embedded in the referred `User` document.
Invite-link attribution at signup is saved with account creation. Later claims
use an atomic conditional update requiring no existing referral and an account
age below 24 hours. The attribution stores its source and creation time.
No migration or backfill is required. Additive indexes on referrer, status and
the unique sparse invite code support queries; `npm run verify:indexes` can
explicitly build them after deployment.

Before redirecting to Google, the signup form saves the selected role and any
invite code in a short-lived HttpOnly, SameSite=Lax cookie. The real OAuth
callback consumes it and calls `syncGoogleUser`. A link applies on account
creation, or to an existing account only while the same 24-hour rule allows it.
The login flow clears cancelled manual signup context but preserves invite
links through the Google redirect. Legacy API clients can still submit a
referrer email at account creation.

Successful email signup starts an unverified credentials session so the
welcome pop-up appears before the email-verification page. Existing verified
email gates still protect contact reveals and professional listing submission.
Google remains responsible for authentication; referral context never grants
a session or admin access.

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
real credential signup, invite-link cookies, Google preflight and callback
account writing, stable invite codes for old accounts, repeat signup/login,
the 24-hour boundary, later claims, dismissal, concurrent attribution,
self-referrals, admin authorization, verification gates, concurrent payment
recording, rejection totals, member privacy and admin profile navigation.
It does not automate a live Google account consent flow or send a real payment.
