import { ImageResponse } from "next/og";

/** The app icon (a ✓ on the brand gradient), drawn as a PNG at any size. */
export function renderAppIcon(size: number, { padded = false } = {}) {
  // "maskable" icons get cropped into circles/squircles by Android, so keep the mark smaller
  const mark = Math.round(size * (padded ? 0.42 : 0.56));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #4f5bff, #a855f7)",
        }}
      >
        <svg width={mark} height={mark} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12.5l5 5L20 6.5" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
