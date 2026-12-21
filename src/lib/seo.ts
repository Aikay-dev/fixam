import type { Metadata } from "next";

import { SITE } from "./constants";

/** Search/share URLs always point at the public origin, including on previews. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE.url).toString();
}

export function isIndexableDeployment({
  siteUrl = process.env.NEXT_PUBLIC_SITE_URL,
  deploymentEnv = process.env.VERCEL_ENV,
  nodeEnv = process.env.NODE_ENV,
}: {
  siteUrl?: string;
  deploymentEnv?: string;
  nodeEnv?: string;
} = {}): boolean {
  // Vercel's deployment environment is authoritative. A stale public URL
  // setting must not make a real production deployment look like a preview.
  if (deploymentEnv === "production") return true;
  if (deploymentEnv && deploymentEnv !== "production") return false;
  if (!siteUrl) return nodeEnv === "production";
  try {
    const url = new URL(siteUrl);
    return url.protocol === "https:" &&
      [SITE.domain, `www.${SITE.domain}`].includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export const shareImage = {
  url: absoluteUrl("/share-image.png"),
  width: 1200,
  height: 630,
  alt: "Fixxam — Find trusted artisans and professionals in Nigeria",
};

/** Next replaces nested metadata rather than merging it. */
export function pageMetadata({
  title,
  description,
  path,
  image,
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: "website" | "profile";
}): Metadata {
  const socialTitle = `${title} | ${SITE.name}`;
  const images = image ? [{ url: image, alt: title }] : [shareImage];
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: {
      title: socialTitle,
      description,
      url: absoluteUrl(path),
      type,
      locale: SITE.locale,
      siteName: SITE.name,
      images,
    },
    twitter: { card: "summary_large_image", title: socialTitle, description, images },
  };
}

/** Handles first-party copy already stored by the original category seed. */
export function rebrandCopy(copy: string): string {
  return copy.replace(/\bFixam\b/gi, SITE.name).replace(/fix-am\.ng/gi, SITE.domain);
}

/** Keep user-written bios/reviews from terminating the structured-data script. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE.url}/#organization`,
        name: SITE.name,
        url: `${SITE.url}/`,
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/brand/fixxam-mark.svg"),
          width: 512,
          height: 512,
        },
        description: SITE.description,
        email: SITE.supportEmail,
        areaServed: { "@type": "Country", name: "Nigeria" },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE.url}/#website`,
        name: SITE.name,
        url: `${SITE.url}/`,
        inLanguage: "en-NG",
        publisher: { "@id": `${SITE.url}/#organization` },
      },
    ],
  };
}
