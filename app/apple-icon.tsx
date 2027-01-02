import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#161616", color: "#faf9f7", fontSize: 112, fontWeight: 900 }}>
        K<span style={{ color: "#ee7640" }}>.</span>
      </div>
    ),
    size,
  );
}
