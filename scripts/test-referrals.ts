/**
 * Real HTTP/auth + MongoDB integration tests. Uses a fresh, isolated database,
 * starts its own local server and disables all outbound mail. No live users,
 * referrals or payments are touched. Requires the configured MongoDB server.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { once } from "node:events";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
const database = `fixxam_referral_test_${Date.now()}`;
process.env.MONGODB_DB_NAME = database;
process.env.RESEND_API_KEY = "";
process.env.AUTH_SECRET = "fixxam-isolated-referral-test-secret-2026";
process.env.AUTH_GOOGLE_ID = "referral-test.apps.googleusercontent.com";
process.env.AUTH_GOOGLE_SECRET = "isolated-test-only";
process.env.ADMIN_EMAILS = "";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3017";
process.env.AUTH_URL = "http://localhost:3017";
const BASE = "http://localhost:3017";
const password = "referral-test-9482";
const require = createRequire(import.meta.url);
const testPhoto = (id: string) => ({
  publicId: `referral-test/${id}`,
  url: `https://res.cloudinary.com/fixxam-test/image/upload/${id}.jpg`,
});
const profilePhoto = testPhoto("profile");
const workPhotos = [
  testPhoto("work-1"),
  testPhoto("work-2"),
  testPhoto("work-3"),
];

class Session {
  jar = new Map<string, string>();
  async fetch(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set(
      "cookie",
      [...this.jar].map(([key, value]) => `${key}=${value}`).join("; "),
    );
    headers.set("origin", BASE);
    const response = await fetch(BASE + path, {
      ...init,
      headers,
      redirect: "manual",
    });
    for (const raw of response.headers.getSetCookie()) {
      const pair = raw.split(";")[0]!;
      const split = pair.indexOf("=");
      const name = pair.slice(0, split);
      const value = pair.slice(split + 1);
      if (!value) this.jar.delete(name);
      else this.jar.set(name, value);
    }
    return response;
  }
  json(path: string, data: unknown, method = "POST") {
    return this.fetch(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  }
  async signIn(email: string) {
    const csrf = await (await this.fetch("/api/auth/csrf")).json();
    await this.fetch("/api/auth/callback/credentials", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ csrfToken: csrf.csrfToken, email, password }),
    });
    assert.ok(
      [...this.jar.keys()].some((key) => key.includes("session-token")),
      `session for ${email}`,
    );
  }
}

async function main() {
  const { connectDB, disconnectDB, mongoose } = await import("../src/lib/db");
  const { User } = await import("../src/models/user");
  const { AuditLog } = await import("../src/models/moderation");
  const { ArtisanProfile } = await import("../src/models/artisan-profile");
  const { hashPassword } = await import("../src/lib/auth/password");
  const { syncGoogleUser } = await import("../src/lib/auth/google-user");
  const {
    getReferralTotals,
    resolveReferrer,
    decideReferral,
    getReferralInvite,
    getReferralOnboarding,
    claimReferral,
  } = await import("../src/lib/referrals/service");
  const { referralTotals } = await import("../src/lib/referrals/shared");
  const { registerSchema } = await import("../src/lib/validation/auth");
  const { referralPhotoRequirements } =
    await import("../src/lib/referrals/photos");
  await connectDB();
  assert.equal(mongoose.connection.db!.databaseName, database);
  const hash = await hashPassword(password);
  const [referrer, other, admin, impostor] = await User.create([
    {
      name: "Ifeoma Referral",
      email: "ifeoma@example.test",
      emailVerified: new Date(),
      roles: ["customer", "artisan"],
      passwordHash: hash,
      authProviders: ["credentials"],
    },
    {
      name: "Bassey Independent",
      email: "bassey@example.test",
      emailVerified: new Date(),
      passwordHash: hash,
      authProviders: ["credentials"],
    },
    {
      name: "Referral Test Admin",
      email: "emmanese2020@gmail.com",
      emailVerified: new Date(),
      roles: ["admin", "customer"],
      passwordHash: hash,
      authProviders: ["credentials"],
    },
    {
      name: "Unlisted Admin",
      email: "unlisted@example.test",
      emailVerified: new Date(),
      roles: ["admin"],
      passwordHash: hash,
      authProviders: ["credentials"],
    },
  ]);
  await User.init();
  let output = "";
  const server = spawn(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "dev", "--port", "3017"],
    {
      env: { ...process.env, NODE_ENV: "development" },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  server.stdout.on("data", (chunk) => {
    output = (output + String(chunk)).slice(-16000);
  });
  server.stderr.on("data", (chunk) => {
    output = (output + String(chunk)).slice(-16000);
  });
  let assertions = 0;
  function checked(message: string) {
    assertions++;
    console.log(`PASS ${message}`);
  }
  try {
    const deadline = Date.now() + 120_000;
    while (!output.includes("Ready in")) {
      if (server.exitCode !== null || Date.now() > deadline)
        throw new Error("Test server did not start. " + output);
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    const newUser = {
      name: "Chisom Referred",
      email: "chisom@example.test",
      password,
      role: "customer",
      referrerEmail: " IFEOMA@example.test ",
    };
    const publicClient = new Session();
    assert.equal(registerSchema.parse(newUser).referrerEmail, referrer.email);
    assert.equal(referralPhotoRequirements(null).complete, false);
    assert.equal(
      referralPhotoRequirements({ portfolio: workPhotos }).complete,
      false,
    );
    assert.equal(
      referralPhotoRequirements({
        avatar: profilePhoto,
        portfolio: workPhotos.slice(0, 2),
      }).complete,
      false,
    );
    assert.equal(
      referralPhotoRequirements({
        avatar: profilePhoto,
        portfolio: [workPhotos[0], workPhotos[0], workPhotos[0]],
      }).complete,
      false,
    );
    assert.equal(
      referralPhotoRequirements({
        avatar: profilePhoto,
        portfolio: [
          workPhotos[0],
          { ...workPhotos[0], publicId: "different-id" },
          workPhotos[1],
        ],
      }).complete,
      false,
    );
    assert.equal(
      referralPhotoRequirements({ avatar: profilePhoto, portfolio: workPhotos })
        .complete,
      true,
    );
    checked(
      "photo eligibility requires a real DP and three distinct work photos",
    );
    assert.equal(
      registerSchema.safeParse({ ...newUser, referrerEmail: "not-an-email" })
        .success,
      false,
    );
    checked("referrer email is normalized and validated");
    let response = await publicClient.json("/api/auth/register", {
      ...newUser,
      referrerEmail: newUser.email,
    });
    assert.equal(response.status, 400);
    assert.equal(await User.countDocuments({ email: newUser.email }), 0);
    response = await publicClient.json("/api/auth/register", {
      ...newUser,
      referrerEmail: "missing@example.test",
    });
    assert.equal(response.status, 400);
    checked(
      "self-referrals and unknown referrers cannot create attributed accounts",
    );
    response = await publicClient.json("/api/auth/register", newUser);
    assert.equal(response.status, 201);
    const referred = await User.findOne({ email: newUser.email }).orFail();
    assert.equal(
      String(referred.referral?.referrerUserId),
      String(referrer._id),
    );
    assert.equal(referred.referral?.amountNaira, 500);
    assert.equal(referred.referral?.status, "pending");
    assert.equal(
      (await getReferralTotals(String(referrer._id))).expectedNaira,
      0,
    );
    checked("email signup records exactly one pending ₦500 referral");
    response = await publicClient.json("/api/auth/register", {
      ...newUser,
      referrerEmail: other.email,
    });
    assert.equal(response.status, 201);
    assert.equal(
      String(
        (await User.findById(referred._id).orFail()).referral?.referrerUserId,
      ),
      String(referrer._id),
    );
    checked("signup retry cannot change attribution or duplicate the reward");

    const google = new Session();
    response = await google.json("/api/auth/google-signup", {
      role: "artisan",
      referrerEmail: referrer.email,
    });
    assert.equal(response.status, 200);
    const intentCookie = response.headers
      .getSetCookie()
      .find((value) => value.startsWith("fixxam-google-signup="));
    assert.match(intentCookie!, /HttpOnly/i);
    assert.match(intentCookie!, /SameSite=lax/i);
    const intent = JSON.parse(
      decodeURIComponent(google.jar.get("fixxam-google-signup")!),
    );
    assert.equal(intent.referrerEmail, referrer.email);
    assert.equal(
      await syncGoogleUser(
        {
          email: "google@example.test",
          name: "Olumide Google",
          emailVerified: true,
        },
        intent,
      ),
      true,
    );
    const googleUser = await User.findOne({
      email: "google@example.test",
    }).orFail();
    assert.equal(
      String(googleUser.referral?.referrerUserId),
      String(referrer._id),
    );
    assert.ok(googleUser.roles.includes("artisan"));
    assert.ok(googleUser.emailVerified);
    checked(
      "Google signup context reaches the callback account writer with referral and selected role",
    );
    await syncGoogleUser(
      { email: googleUser.email, emailVerified: true },
      { role: "customer", referrerEmail: other.email },
    );
    await syncGoogleUser({ email: other.email, emailVerified: true }, intent);
    assert.equal(
      String(
        (await User.findById(googleUser._id).orFail()).referral?.referrerUserId,
      ),
      String(referrer._id),
    );
    assert.equal((await User.findById(other._id).orFail()).referral, null);
    assert.equal((await getReferralTotals(String(referrer._id))).total, 2);
    assert.equal(
      await syncGoogleUser(
        { email: "unverified-google@example.test", emailVerified: false },
        intent,
      ),
      false,
    );
    assert.equal(
      await User.countDocuments({ email: "unverified-google@example.test" }),
      0,
    );
    await assert.rejects(
      syncGoogleUser(
        { email: "not-created@example.test", emailVerified: true },
        { role: "customer", referrerEmail: "not-created@example.test" },
      ),
    );
    response = await google.fetch("/api/auth/google-signup", {
      method: "DELETE",
    });
    assert.equal(response.status, 200);
    assert.equal(google.jar.has("fixxam-google-signup"), false);
    response = await fetch(BASE + "/api/auth/google-signup", {
      method: "POST",
      headers: {
        origin: "https://unrelated.example",
        "content-type": "application/json",
      },
      body: JSON.stringify(intent),
    });
    assert.equal(response.status, 403);
    checked(
      "Google repeat logins, existing accounts, self-referrals, stale intent and cross-site context are guarded",
    );

    const member = new Session();
    const unrelated = new Session();
    const adminSession = new Session();
    const impostorSession = new Session();
    await member.signIn(referrer.email);
    await unrelated.signIn(other.email);
    await adminSession.signIn(admin.email);
    await impostorSession.signIn(impostor.email);
    const endpoint = `/api/admin/referrals/${referred._id}`;
    assert.equal(
      (await publicClient.json(endpoint, { action: "approve" }, "PATCH"))
        .status,
      401,
    );
    assert.equal(
      (await member.json(endpoint, { action: "approve" }, "PATCH")).status,
      403,
    );
    assert.equal(
      (await impostorSession.json(endpoint, { action: "approve" }, "PATCH"))
        .status,
      403,
    );
    checked("only allowlisted admins can review or mark referrals paid");
    assert.equal(
      (await adminSession.json(endpoint, { action: "approve" }, "PATCH"))
        .status,
      400,
    );
    assert.equal(
      (await adminSession.json(endpoint, { action: "mark_paid" }, "PATCH"))
        .status,
      400,
    );
    checked(
      "unverified accounts cannot be approved and pending referrals cannot be paid",
    );
    await User.updateOne(
      { _id: referred._id },
      { $set: { emailVerified: new Date() } },
    );
    const [referredProfile] = await ArtisanProfile.create([
      {
        userId: referred._id,
        displayName: "Chisom Referred Professional",
        slug: "chisom-referral-test",
        status: "draft",
        phone: "+2348035550147",
      },
      {
        userId: other._id,
        displayName: "Independent Professional",
        slug: "independent-referral-test",
        status: "draft",
        phone: "+2348035550148",
      },
    ]);
    const professionalHtml = await (
      await adminSession.fetch("/admin/professionals?status=draft")
    ).text();
    assert.match(professionalHtml, /Referred by:/);
    assert.match(professionalHtml, /Ifeoma Referral \(ifeoma@example.test\)/);
    assert.match(professionalHtml, new RegExp(`/admin/users/${referrer._id}`));
    assert.match(professionalHtml, /None/);
    checked("professional admin cards show the linked referrer or None");

    assert.equal(
      (await getReferralTotals(String(referrer._id))).expectedNaira,
      0,
    );
    const approveProfileEndpoint = `/api/admin/artisans/${referredProfile._id}`;
    response = await adminSession.json(
      approveProfileEndpoint,
      { action: "approve" },
      "PATCH",
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).referralApproved, false);
    assert.equal(
      (await User.findById(referred._id).orFail()).referral?.status,
      "pending",
    );
    assert.equal(
      (await getReferralTotals(String(referrer._id))).expectedNaira,
      0,
    );
    assert.equal(
      (await adminSession.json(endpoint, { action: "approve" }, "PATCH"))
        .status,
      400,
    );
    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { portfolio: workPhotos } },
    );
    assert.equal(
      (await adminSession.json(endpoint, { action: "approve" }, "PATCH"))
        .status,
      400,
    );
    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { avatar: profilePhoto, portfolio: workPhotos.slice(0, 2) } },
    );
    assert.equal(
      (await adminSession.json(endpoint, { action: "approve" }, "PATCH"))
        .status,
      400,
    );
    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { portfolio: [workPhotos[0], workPhotos[0], workPhotos[0]] } },
    );
    assert.equal(
      (await adminSession.json(endpoint, { action: "approve" }, "PATCH"))
        .status,
      400,
    );
    checked(
      "professional approval cannot approve a referral with missing DP, too few photos or repeated work photos",
    );
    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { portfolio: workPhotos } },
    );
    response = await adminSession.json(
      approveProfileEndpoint,
      { action: "approve" },
      "PATCH",
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).referralApproved, true);
    let totals = await getReferralTotals(String(referrer._id));
    assert.equal(totals.expectedNaira, 500);
    assert.equal(totals.approvedNaira, 500);
    assert.equal(totals.underReviewNaira, 500);
    assert.equal(
      (await User.findById(referred._id).orFail()).referral?.status,
      "approved",
    );
    assert.equal(
      await AuditLog.countDocuments({ action: "referral.approve" }),
      1,
    );
    checked(
      "professional approval automatically approves its pending ₦500 reward; other pending referrals earn nothing yet",
    );
    response = await adminSession.json(
      approveProfileEndpoint,
      { action: "approve" },
      "PATCH",
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).referralApproved, false);
    assert.equal(
      await AuditLog.countDocuments({ action: "referral.approve" }),
      1,
    );
    checked(
      "reapproving a professional cannot duplicate referral approval or earnings",
    );

    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { avatar: null } },
    );
    totals = await getReferralTotals(String(referrer._id));
    assert.equal(totals.expectedNaira, 0);
    assert.equal(totals.photoBlockedApproved, 1);
    assert.equal(
      (await adminSession.json(endpoint, { action: "mark_paid" }, "PATCH"))
        .status,
      400,
    );
    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { avatar: profilePhoto, portfolio: workPhotos.slice(0, 2) } },
    );
    assert.equal(
      (await getReferralTotals(String(referrer._id))).expectedNaira,
      0,
    );
    assert.equal(
      (await adminSession.json(endpoint, { action: "mark_paid" }, "PATCH"))
        .status,
      400,
    );
    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { portfolio: workPhotos } },
    );
    assert.equal(
      (await getReferralTotals(String(referrer._id))).expectedNaira,
      500,
    );
    checked(
      "removing required photos excludes approved rewards from expected payment and blocks payment until restored",
    );

    const paidResults = await Promise.all([
      adminSession.json(
        endpoint,
        { action: "mark_paid", paymentReference: "test-transfer-47" },
        "PATCH",
      ),
      adminSession.json(
        endpoint,
        { action: "mark_paid", paymentReference: "duplicate-test" },
        "PATCH",
      ),
    ]);
    assert.deepEqual(
      paidResults.map((value) => value.status).sort(),
      [200, 400],
    );
    assert.equal(
      (
        await adminSession.json(
          endpoint,
          { action: "reject", reason: "Cannot reverse a paid record" },
          "PATCH",
        )
      ).status,
      400,
    );
    totals = await getReferralTotals(String(referrer._id));
    assert.equal(totals.expectedNaira, 0);
    assert.equal(totals.paidNaira, 500);
    const paidUser = await User.findById(referred._id).orFail();
    assert.ok(paidUser.referral?.paidAt);
    assert.equal(String(paidUser.referral?.paidBy), String(admin._id));
    assert.equal(paidUser.referral?.history.length, 2);
    assert.equal(
      await AuditLog.countDocuments({ action: "referral.mark_paid" }),
      1,
    );
    checked(
      "concurrent payment recording is single-use, audited and moves expected earnings into paid",
    );
    await ArtisanProfile.updateOne(
      { _id: referredProfile._id },
      { $set: { avatar: null, portfolio: [] } },
    );
    assert.equal(
      (await getReferralTotals(String(referrer._id))).paidNaira,
      500,
    );
    checked(
      "photo removal never rewrites payment history or already-paid earnings",
    );
    response = await adminSession.json(
      approveProfileEndpoint,
      { action: "approve" },
      "PATCH",
    );
    assert.equal(response.status, 200);
    assert.equal(
      (await User.findById(referred._id).orFail()).referral?.status,
      "paid",
    );
    assert.equal(
      (await getReferralTotals(String(referrer._id))).expectedNaira,
      0,
    );
    checked(
      "professional reapproval preserves paid referrals without creating another payable reward",
    );

    const googleEndpoint = `/api/admin/referrals/${googleUser._id}`;
    assert.equal(
      (await adminSession.json(googleEndpoint, { action: "reject" }, "PATCH"))
        .status,
      400,
    );
    assert.equal(
      (
        await adminSession.json(
          googleEndpoint,
          { action: "reject", reason: "Duplicate business account" },
          "PATCH",
        )
      ).status,
      200,
    );
    totals = await getReferralTotals(String(referrer._id));
    assert.equal(totals.expectedNaira, 0);
    assert.equal(totals.paidNaira, 500);
    assert.equal(totals.rejected, 1);
    assert.equal(
      (
        await adminSession.json(
          googleEndpoint,
          { action: "mark_paid" },
          "PATCH",
        )
      ).status,
      400,
    );
    checked(
      "rejected referrals require a reason and contribute ₦0 to expected payments",
    );
    const rejectedProfessional = await ArtisanProfile.create({
      userId: googleUser._id,
      displayName: "Google Rejected Referral",
      slug: "google-rejected-referral-test",
      status: "pending_review",
      phone: "+2348035550149",
    });
    response = await adminSession.json(
      `/api/admin/artisans/${rejectedProfessional._id}`,
      { action: "approve" },
      "PATCH",
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).referralApproved, false);
    assert.equal(
      (await User.findById(googleUser._id).orFail()).referral?.status,
      "rejected",
    );
    assert.equal(
      (await getReferralTotals(String(referrer._id))).expectedNaira,
      0,
    );
    checked("professional approval cannot revive a rejected referral");

    const memberHtml = await (await member.fetch("/account/referrals")).text();
    assert.match(memberHtml, /Chisom Referred/);
    assert.match(memberHtml, /Duplicate business account/);
    assert.match(memberHtml, /Paid so far/);
    assert.doesNotMatch(memberHtml, /test-transfer-47/);
    const independentHtml = await (
      await unrelated.fetch("/account/referrals")
    ).text();
    assert.doesNotMatch(
      independentHtml,
      /Chisom Referred|Duplicate business account/,
    );
    const proPage = await member.fetch("/pro/referrals");
    assert.equal(proPage.status, 200);
    const profilePage = await adminSession.fetch(
      `/admin/users/${googleUser._id}`,
    );
    assert.equal(profilePage.status, 200);
    assert.match(await profilePage.text(), /google@example.test/);
    const privateProfile = await member.fetch(`/admin/users/${googleUser._id}`);
    assert.ok([303, 307].includes(privateProfile.status));
    const adminHtml = await (
      await adminSession.fetch("/admin/referrals")
    ).text();
    assert.match(adminHtml, /Review profile/);
    assert.match(adminHtml, /test-transfer-47/);
    checked(
      "member and professional dashboards, admin profile links and referral privacy work over real HTTP",
    );

    const invite = await getReferralInvite(String(referrer._id));
    assert.equal(
      (await getReferralInvite(String(referrer._id))).url,
      invite.url,
    );
    assert.match(invite.url, /\/r\/[A-Za-z0-9_-]{14}$/);
    assert.ok(!invite.url.includes(referrer.email));
    await User.collection.updateOne(
      { _id: other._id },
      { $unset: { referralCode: "" } },
    );
    const legacyInvites = await Promise.all([
      getReferralInvite(String(other._id)),
      getReferralInvite(String(other._id)),
    ]);
    assert.equal(legacyInvites[0].code, legacyInvites[1].code);
    checked(
      "invite links are stable, hide emails and are created safely for existing members",
    );

    const linkedEmail = new Session();
    response = await linkedEmail.fetch(`/r/${invite.code}`);
    assert.equal(response.status, 307);
    assert.equal(
      new URL(response.headers.get("location")!).pathname,
      "/signup",
    );
    assert.match(
      response.headers.getSetCookie().join(";"),
      /fixxam-referral-link=.*HttpOnly/,
    );
    response = await linkedEmail.json("/api/auth/register", {
      ...newUser,
      email: "invite-email@example.test",
      referrerEmail: undefined,
    });
    assert.equal(response.status, 201);
    const invitedEmail = await User.findOne({
      email: "invite-email@example.test",
    }).orFail();
    assert.equal(
      String(invitedEmail.referral?.referrerUserId),
      String(referrer._id),
    );
    assert.equal(invitedEmail.referral?.source, "link");
    assert.equal(linkedEmail.jar.has("fixxam-referral-link"), false);
    await linkedEmail.signIn(invitedEmail.email);
    let onboarding = await (await linkedEmail.fetch("/api/me/referral")).json();
    assert.equal(onboarding.shouldPrompt, true);
    assert.equal(onboarding.canClaim, false);
    assert.equal(onboarding.referral.name, referrer.name);
    checked(
      "email signup automatically attributes invite links and exposes the welcome confirmation",
    );

    const linkedGoogle = new Session();
    await linkedGoogle.fetch(`/r/${invite.code}`);
    response = await linkedGoogle.json("/api/auth/google-signup", {
      role: "artisan",
    });
    assert.equal(response.status, 200);
    const linkedIntent = JSON.parse(
      decodeURIComponent(linkedGoogle.jar.get("fixxam-google-signup")!),
    );
    assert.equal(linkedIntent.referralCode, invite.code);
    await syncGoogleUser(
      {
        email: "invite-google@example.test",
        name: "Nneka Google",
        emailVerified: true,
      },
      linkedIntent,
    );
    const invitedGoogle = await User.findOne({
      email: "invite-google@example.test",
    }).orFail();
    assert.equal(
      String(invitedGoogle.referral?.referrerUserId),
      String(referrer._id),
    );
    assert.equal(invitedGoogle.referral?.source, "link");
    assert.ok(invitedGoogle.roles.includes("artisan"));
    checked(
      "Google signup preserves the invite link through preflight and callback attribution",
    );

    const latePerson = await User.create({
      name: "Zainab Late Referral",
      email: "late@example.test",
      passwordHash: hash,
      authProviders: ["credentials"],
      createdAt: new Date(Date.now() - 23 * 60 * 60 * 1000),
    });
    const lateSession = new Session();
    await lateSession.signIn(latePerson.email);
    onboarding = await (await lateSession.fetch("/api/me/referral")).json();
    assert.equal(onboarding.canClaim, true);
    assert.equal(onboarding.shouldPrompt, true);
    assert.equal(
      new Date(onboarding.expiresAt).getTime() - latePerson.createdAt.getTime(),
      24 * 60 * 60 * 1000,
    );
    response = await lateSession.json("/api/me/referral", {
      action: "dismiss",
    });
    assert.equal(response.status, 200);
    onboarding = await response.json();
    assert.equal(onboarding.shouldPrompt, false);
    assert.equal(onboarding.canClaim, true);
    assert.equal(
      (
        await lateSession.json("/api/me/referral", {
          action: "claim_email",
          email: latePerson.email,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await lateSession.json("/api/me/referral", {
          action: "claim_email",
          email: "missing@example.test",
        })
      ).status,
      400,
    );
    response = await lateSession.json("/api/me/referral", {
      action: "claim_email",
      email: " IFEOMA@example.test ",
    });
    assert.equal(response.status, 200);
    onboarding = await response.json();
    assert.equal(onboarding.canClaim, false);
    const lateSaved = await User.findById(latePerson._id).orFail();
    assert.equal(lateSaved.referral?.amountNaira, 500);
    assert.equal(lateSaved.referral?.status, "pending");
    assert.equal(
      String(lateSaved.referral?.referrerUserId),
      String(referrer._id),
    );
    assert.ok(lateSaved.referral?.attributedAt);
    assert.equal(
      (
        await lateSession.json("/api/me/referral", {
          action: "claim_email",
          email: other.email,
        })
      ).status,
      409,
    );
    checked(
      "dismissed prompts can be reopened and referrals saved once during the first 24 hours",
    );

    const expired = await User.create({
      name: "Expired Window",
      email: "expired@example.test",
      passwordHash: hash,
      authProviders: ["credentials"],
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    });
    const expiredSession = new Session();
    await expiredSession.signIn(expired.email);
    assert.equal(
      (await (await expiredSession.fetch("/api/me/referral")).json()).canClaim,
      false,
    );
    assert.equal(
      (
        await expiredSession.json("/api/me/referral", {
          action: "claim_email",
          email: referrer.email,
        })
      ).status,
      410,
    );
    assert.equal((await User.findById(expired._id).orFail()).referral, null);
    assert.equal(
      (
        await publicClient.json("/api/me/referral", {
          action: "claim_email",
          email: referrer.email,
        })
      ).status,
      401,
    );
    response = await fetch(BASE + "/api/me/referral", {
      method: "POST",
      headers: {
        origin: "https://unrelated.example",
        "content-type": "application/json",
      },
      body: JSON.stringify({ action: "dismiss" }),
    });
    assert.equal(response.status, 403);
    checked(
      "the exact 24-hour boundary, sign-in requirement and cross-site protection are enforced by the API",
    );

    const concurrent = await User.create({
      name: "Concurrent Claim",
      email: "race@example.test",
      passwordHash: hash,
      authProviders: ["credentials"],
    });
    const raceResults = await Promise.allSettled([
      claimReferral(String(concurrent._id), { email: referrer.email }),
      claimReferral(String(concurrent._id), { email: other.email }),
    ]);
    assert.equal(
      raceResults.filter((result) => result.status === "fulfilled").length,
      1,
    );
    assert.equal(
      (await User.findById(concurrent._id).orFail()).referral?.status,
      "pending",
    );
    checked("simultaneous claims cannot overwrite the first saved referrer");

    const approvedLate = await User.create({
      name: "Already Approved Professional",
      email: "approved-late@example.test",
      emailVerified: new Date(),
      passwordHash: hash,
      authProviders: ["credentials"],
    });
    await ArtisanProfile.create({
      userId: approvedLate._id,
      displayName: approvedLate.name,
      slug: "approved-late-referral-test",
      status: "approved",
      reviewedBy: admin._id,
      phone: "+2348035550150",
      avatar: profilePhoto,
      portfolio: workPhotos,
    });
    const approvedLateReferral = await claimReferral(String(approvedLate._id), {
      email: referrer.email,
    });
    assert.equal(approvedLateReferral?.status, "approved");
    assert.equal(approvedLateReferral?.amountNaira, 500);
    checked(
      "a referral added within 24 hours also uses an existing professional approval",
    );

    const completingPhotos = await User.create({
      name: "Completing Photos",
      email: "photos-complete@example.test",
      emailVerified: new Date(),
      roles: ["customer", "artisan"],
      passwordHash: hash,
      authProviders: ["credentials"],
      referral: { referrerUserId: referrer._id },
    });
    await ArtisanProfile.create({
      userId: completingPhotos._id,
      displayName: completingPhotos.name,
      slug: "photos-complete-test",
      status: "approved",
      reviewedBy: admin._id,
      avatar: profilePhoto,
      portfolio: workPhotos.slice(0, 2),
    });
    const photosSession = new Session();
    await photosSession.signIn(completingPhotos.email);
    response = await photosSession.json(
      "/api/me/profile",
      { media: { avatar: profilePhoto, portfolio: workPhotos } },
      "PATCH",
    );
    assert.equal(response.status, 200);
    assert.equal(
      (await User.findById(completingPhotos._id).orFail()).referral?.status,
      "approved",
    );
    const photoState = await (
      await photosSession.fetch("/api/me/referral")
    ).json();
    assert.equal(photoState.referral.photos.complete, true);
    checked(
      "saving the last required work photo unlocks a pending referral on an already-approved listing",
    );

    const loggedInLink = new Session();
    const existingNew = await User.create({
      name: "Existing New Member",
      email: "existing-new@example.test",
      passwordHash: hash,
      authProviders: ["credentials"],
    });
    await loggedInLink.signIn(existingNew.email);
    response = await loggedInLink.fetch(`/r/${invite.code}`);
    assert.equal(
      new URL(response.headers.get("location")!).pathname,
      "/account/referrals",
    );
    assert.equal(
      (await (await loggedInLink.fetch("/api/me/referral")).json())
        .hasInviteLink,
      true,
    );
    response = await loggedInLink.json("/api/me/referral", {
      action: "claim_link",
    });
    assert.equal(response.status, 200);
    assert.equal(
      String(
        (await User.findById(existingNew._id).orFail()).referral
          ?.referrerUserId,
      ),
      String(referrer._id),
    );
    await syncGoogleUser({
      email: "late-google@example.test",
      name: "Late Google",
      emailVerified: true,
    });
    await syncGoogleUser(
      { email: "late-google@example.test", emailVerified: true },
      { role: "customer", referralCode: invite.code },
    );
    assert.equal(
      String(
        (await User.findOne({ email: "late-google@example.test" }).orFail())
          .referral?.referrerUserId,
      ),
      String(referrer._id),
    );
    await syncGoogleUser(
      { email: expired.email, emailVerified: true },
      { role: "customer", referralCode: invite.code },
    );
    assert.equal((await User.findById(expired._id).orFail()).referral, null);
    assert.equal(
      (await getReferralOnboarding(String(concurrent._id))).canClaim,
      false,
    );
    checked(
      "invite links also apply to eligible signed-in and Google members without crediting expired accounts",
    );
    await User.updateOne({ _id: other._id }, { $set: { status: "suspended" } });
    await assert.rejects(resolveReferrer(other.email));
    // The concurrent attribution may have selected this member as referrer.
    assert.ok((await getReferralTotals(String(other._id))).total <= 1);
    assert.equal(
      referralTotals([{ status: "rejected", amountNaira: 1500, count: 3 }])
        .expectedNaira,
      0,
    );
    await assert.rejects(
      decideReferral(String(googleUser._id), String(admin._id), {
        action: "approve",
      }),
    );
    checked(
      "suspended referrers, terminal states and rejected totals stay excluded",
    );
    console.log(
      `\n${assertions} referral integration groups passed in isolated database ${database}.`,
    );
  } catch (error) {
    console.error("Test server output:\n" + output);
    throw error;
  } finally {
    server.kill();
    await Promise.race([
      once(server, "exit"),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
    if (
      mongoose.connection.db?.databaseName === database &&
      database.startsWith("fixxam_referral_test_")
    ) {
      await mongoose.connection.db.dropDatabase();
    }
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
