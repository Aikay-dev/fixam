import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

/** PNG for email clients that strip inline SVG. White mark on the navy header. */
export const dynamic = "force-static";

export async function GET() {
  return new ImageResponse(
    <svg width="128" height="128" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="15" fill={BRAND.navy} />
      <g transform="translate(10 10) scale(0.916667)">
        <path d={BRAND.primaryPath} fill="#FFFFFF" />
        <path d={BRAND.accentPath} fill="#FFFFFF" />
      </g>
    </svg>,
    { width: 128, height: 128 },
  );
}
