import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex",
      alignItems: "center", justifyContent: "center", background: BRAND.navy }}>
      <svg width="132" height="132" viewBox={BRAND.viewBox}>
        <path d={BRAND.primaryPath} fill="#FFFFFF" />
        <path d={BRAND.accentPath} fill="#FFFFFF" />
      </svg>
    </div>, size,
  );
}
