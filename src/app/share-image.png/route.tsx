import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BRAND } from "@/lib/brand";
import { SITE } from "@/lib/constants";

export const dynamic = "force-static";

export async function GET() {
  const logo = await readFile(join(process.cwd(), "public/brand/fixxam-logo-reversed.svg"));
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex",
      flexDirection: "column", justifyContent: "space-between", padding: "64px 72px",
      background: BRAND.navy, color: "white", fontFamily: "sans-serif" }}>
      {/* Outlined wordmark artwork keeps the logo consistent without fetching fonts. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/svg+xml;base64,${logo.toString("base64")}`} width={284} height={80} alt={SITE.name} />
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 66, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2,
          maxWidth: 950 }}>Find trusted artisans &amp; professionals in Nigeria.</div>
        <div style={{ fontSize: 26, color: "#D6DEE7" }}>
          Read reviews. See their work. Connect directly.
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
        borderTop: "1px solid #3B526D", paddingTop: 24, fontSize: 24 }}>
        <span style={{ color: BRAND.gold }}>{SITE.tagline}</span>
        <span>{SITE.domain}</span>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
