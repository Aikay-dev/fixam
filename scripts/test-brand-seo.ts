import assert from "node:assert/strict";
import { test } from "node:test";
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";

import nextConfig from "../next.config";
import robots from "../src/app/robots";
import { SITE } from "../src/lib/constants";
import {
  absoluteUrl,
  isIndexableDeployment,
  pageMetadata,
  rebrandCopy,
  serializeJsonLd,
  websiteJsonLd,
} from "../src/lib/seo";

test("self-hosted indexing requires the public HTTPS domain; previews stay blocked", () => {
  const production = { nodeEnv: "production", deploymentEnv: "" };
  for (const host of ["fixxam.ng", "www.fixxam.ng"]) {
    assert.equal(isIndexableDeployment({ ...production, siteUrl: `https://${host}` }), true);
  }
  for (const siteUrl of [
    "http://localhost:3000", "https://fix-am.ng", "http://fixxam.ng",
    "https://fixxam.ng.example.com", "https://preview.vercel.app", "invalid",
  ]) {
    assert.equal(isIndexableDeployment({ ...production, siteUrl }), false, siteUrl);
  }
  assert.equal(isIndexableDeployment({
    ...production, siteUrl: SITE.url, deploymentEnv: "preview",
  }), false);
});

test("Vercel production remains indexable with a stale public URL setting", () => {
  for (const siteUrl of ["http://localhost:3000", "https://fix-am.ng", SITE.url]) {
    assert.equal(isIndexableDeployment({
      nodeEnv: "production", deploymentEnv: "production", siteUrl,
    }), true);
    assert.equal(isIndexableDeployment({
      nodeEnv: "production", deploymentEnv: "preview", siteUrl,
    }), false);
  }
});

test("production robots allow the public directory while excluding dashboards", () => {
  const previousUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const previousDeployment = process.env.VERCEL_ENV;
  process.env.NEXT_PUBLIC_SITE_URL = SITE.url;
  process.env.VERCEL_ENV = "production";
  try {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    const disallow = rules.flatMap((rule) => rule.disallow ?? []);
    const blocked = (path: string) => disallow.some((pattern) => new RegExp(`^${pattern}`).test(path));
    assert.equal(blocked("/professionals"), false);
    assert.equal(blocked("/professionals/example"), false);
    assert.equal(blocked("/pro"), true);
    assert.equal(blocked("/pro/profile"), true);
    assert.equal(blocked("/admin/users"), true);
    assert.equal(config.sitemap, "https://fixxam.ng/sitemap.xml");
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previousUrl;
    if (previousDeployment === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previousDeployment;
  }
});

test("page metadata keeps canonicals and complete sharing data on the new origin", () => {
  const metadata = pageMetadata({
    title: "Plumbers in Lagos", description: "Compare plumbers in Lagos.",
    path: "/services/plumber/lagos",
  });
  assert.equal(metadata.alternates?.canonical, "https://fixxam.ng/services/plumber/lagos");
  assert.equal(metadata.openGraph?.siteName, "Fixxam");
  assert.equal(metadata.openGraph?.description, metadata.description);
  assert.equal(metadata.twitter?.description, metadata.description);
  assert.ok(JSON.stringify(metadata.openGraph).includes("https://fixxam.ng/share-image.png"));
  assert.ok(JSON.stringify(metadata.twitter).includes("https://fixxam.ng/share-image.png"));
  assert.equal(absoluteUrl("/professionals/test"), "https://fixxam.ng/professionals/test");
});

test("existing first-party database copy gets the new name and domain", () => {
  assert.equal(
    rebrandCopy("Find a plumber on Fixam | https://fix-am.ng"),
    "Find a plumber on Fixxam | https://fixxam.ng",
  );
  assert.equal(rebrandCopy("Fixxam"), "Fixxam");
});

test("structured data declares the new brand and preserves script-like review text safely", () => {
  const data = websiteJsonLd();
  assert.equal(data["@graph"][0].name, "Fixxam");
  assert.equal(data["@graph"][1].url, "https://fixxam.ng/");
  const review = { reviewBody: "</script><script>alert('review')</script>" };
  const serialized = serializeJsonLd(review);
  assert.ok(!serialized.includes("<"));
  assert.deepEqual(JSON.parse(serialized), review);
});

test("former domains redirect every path permanently and the canonical host does not loop", async () => {
  const redirects = await nextConfig.redirects!();
  const domainRedirects = redirects.filter((rule) => rule.has?.some((item) => item.type === "host"));
  assert.equal(domainRedirects.length, 2);
  for (const rule of domainRedirects) {
    assert.equal(rule.source, "/:path*");
    assert.equal(rule.destination, "https://fixxam.ng/:path*");
    assert.equal(rule.permanent, true);
    assert.ok(!rule.has?.some((item) => ["fixxam.ng", "www.fixxam.ng"].includes(item.value ?? "")));
  }
});

test("current apex and www hosts have no application redirect", async () => {
  for (const host of ["fixxam.ng", "www.fixxam.ng"]) {
    for (const path of ["/", "/about?ref=rebrand", "/robots.txt"]) {
      const response = await unstable_getResponseFromNextConfig({
        url: `https://${host}${path}`,
        nextConfig,
      });
      assert.equal(response.headers.get("location"), null, `${host}${path}`);
      assert.equal(response.status, 200);
    }
  }
});

test("Vercel apex-to-www routing terminates without an app redirect back", async () => {
  // Reproduce the live hosting rule that caused the outage. After Vercel's
  // redirect, the application must serve www rather than return to the apex.
  const platformDestination = new URL("https://www.fixxam.ng/about?ref=rebrand");
  const response = await unstable_getResponseFromNextConfig({
    url: platformDestination.toString(),
    nextConfig,
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("location"), null);
});
