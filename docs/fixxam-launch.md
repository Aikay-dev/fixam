# Fixxam launch notes

The public brand is **Fixxam** and the canonical website is **https://fixxam.ng**.

## Included in this update

- Site copy, account screens, transactional email subjects/templates, support addresses and exported lead filenames use Fixxam.
- The approved "perfect fit" identity uses two complementary rounded forms, with a curved negative-space seam. The site, favicon, Apple touch icon, email PNG and social sharing image use the same geometry and navy/gold palette.
- The rounded wordmark uses a locally hosted, six-letter Nunito subset; its font licence is included in `src/components/brand/fonts/OFL.txt`.
- Portable, outlined SVG wordmarks are in `public/brand/`. They require no installed font.
- Public pages have page-specific titles, descriptions, canonical URLs, Open Graph and Twitter metadata. Sharing uses a generated 1200 × 630 image at `/share-image.png`.
- Homepage WebSite and Organization data identify Fixxam and its logo. Service/profile structured data uses the new canonical origin.
- Filtered directory results are noindex, with crawlable links. Empty service categories remain noindex; empty location combinations remain 404. Private and authentication pages stay out of the sitemap.
- Production robots permit the public `/professionals` directory. Vercel's production deployment flag takes precedence over a stale public URL setting. Preview/local builds have a noindex response header, even if a page overrides inherited robots metadata.
- The sitemap uses the canonical domain and active locations, with no fabricated modification dates on static/service pages.
- Former `fix-am.ng` and `www.fix-am.ng` hosts redirect paths and query strings to `fixxam.ng` with HTTP 308. Vercel controls redirects between the current apex and www domains; the application serves both so it cannot contradict the hosting redirect.
- Existing first-party category descriptions in MongoDB are rebranded when read. Database documents were not rewritten.

## Production settings

Set these in the hosting provider's **production** environment before building:

```dotenv
NEXT_PUBLIC_SITE_URL=https://fixxam.ng
EMAIL_FROM="Fixxam <noreply@fixxam.ng>"
EMAIL_REPLY_TO=support@fixxam.ng
ADMIN_NOTIFY_EMAIL=admin@fixxam.ng
```

Use the team's actual monitored admin address if different. Provision `support@fixxam.ng` and verify the sending domain in Resend before using these email settings. Local development retains the configured Resend sandbox sender, with the Fixxam display name.

If the deployment already sets `AUTH_URL`, change it to `https://fixxam.ng`. Add `https://fixxam.ng/api/auth/callback/google` to the Google OAuth client's authorized redirect URIs, and the new site origin where required. Keep the localhost callback for local development.

Keep the current `MONGODB_DB_NAME=fixam`, `CLOUDINARY_UPLOAD_FOLDER=fixam`, existing hosted image URLs, and existing authentication/fingerprint secrets. Renaming storage or rotating secrets is a separate migration.

The checked-in `.env.example` uses the production URL. For local development, set `NEXT_PUBLIC_SITE_URL=http://localhost:3000` (or the chosen local port) in `.env.local`.

## Domain and Search Console setup

1. Connect `fixxam.ng` and `www.fixxam.ng` to the hosting project and enable HTTPS. For the preferred `https://fixxam.ng` canonical URL, assign the apex to Production and configure the www-to-apex redirect in Vercel's domain settings. Keep apex/www redirect ownership in Vercel; do not add an opposite redirect in application code.
2. If the team owns/used the former `fix-am.ng` domain, keep it and its `www` host connected to this deployment with working HTTPS so the application redirects are reachable.
3. Verify `fixxam.ng` in Google Search Console using a DNS domain property, or set `GOOGLE_SITE_VERIFICATION` to the HTML verification content token for a URL-prefix property and rebuild.
4. Submit `https://fixxam.ng/sitemap.xml`. Request indexing of the homepage and populated service/location pages.
5. If the former domain was already indexed, use Search Console's Change of Address after the redirects are live. Google's [site migration guide](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) covers this process.
6. On the deployed site, confirm `/robots.txt` contains `Allow: /`, the sitemap uses `https://fixxam.ng`, and public pages have no `X-Robots-Tag: noindex` header. The production URL must be set at build time.

Deployment, DNS, mailbox provisioning, Resend verification, OAuth console changes and Search Console submissions have not been performed by this code update.

## Verification

```powershell
npm run lint
npm run typecheck
npm run test:brand-seo
npm run build
```

With a local server running and the existing database available:

```powershell
$env:BASE_URL = 'http://localhost:3001'
npm run test:seo
```

The HTTP SEO suite checks populated/empty service pages, sitemap URLs, canonical metadata, structured data, sharing assets, filtered-page indexing and real host-based redirects. These checks read existing data without sending emails or changing database records.
