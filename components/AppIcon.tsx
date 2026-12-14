import { appColor, appGlyph } from "@/lib/testing";

/** The colored square with the app's emoji or first letter. */
export function AppIcon({
  project,
  size = 48,
}: {
  project: { id: string; name: string; color: string | null; emoji: string | null };
  size?: number;
}) {
  return (
    <div
      className="app-icon"
      style={{ background: appColor(project), width: size, height: size, fontSize: size * 0.45 }}
      aria-hidden="true"
    >
      {appGlyph(project)}
    </div>
  );
}
