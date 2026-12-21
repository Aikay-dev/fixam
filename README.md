# Fixxam

Nigeria's directory for trusted artisans and professionals. Production domain: **https://fixxam.ng**.

Built with Next.js 16 App Router, React 19, TypeScript, Tailwind 4, MongoDB, Auth.js, Resend and Cloudinary.

## Local development

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and supply the existing database and service credentials.
3. Set `NEXT_PUBLIC_SITE_URL=http://localhost:3000` locally.
4. Run `npm run dev` and open http://localhost:3000.

Keep the existing `fixam` database and Cloudinary folder names: they identify persisted data, not the public brand.

## Checks

- `npm run lint`
- `npm run typecheck`
- `npm run test:brand-seo` — domain, indexing, metadata, structured-data and redirect regression checks.
- `npm run test:seo` — HTTP checks against a running server and existing database. Override the target with `BASE_URL`.
- `npm run build`

## Branding and production setup

The shared brand lives in `src/lib/constants.ts` and `src/lib/brand.ts`. Ready-to-use outlined SVG logos are in `public/brand/`. Email and social PNGs are served at `/logo-mark.png` and `/share-image.png`.

See [Fixxam launch notes](docs/fixxam-launch.md) for production environment values, domain redirects, email/OAuth setup and Search Console steps.
