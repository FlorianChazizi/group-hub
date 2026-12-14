// Shared rules and helpers for the testing features.

/** Google Play's closed-testing requirement for new personal developer accounts. */
export const TARGET_TESTERS = 12;
export const TARGET_DAYS = 14;
/** A tester counts as "active" if they tested within this many days (today included). */
export const ACTIVE_WINDOW = 3;
/** Testers who haven't tested for this many days get highlighted with a nudge. */
export const MISSING_AFTER = 2;

export const APP_COLORS = [
  "#4f5bff", "#a855f7", "#ec4899", "#f43f5e",
  "#f97316", "#eab308", "#12a150", "#0ea5e9",
];

/** The app's color: the one the owner picked, or a stable one based on its id. */
export function appColor(p: { id: string; color: string | null }) {
  if (p.color) return p.color;
  let h = 0;
  for (const ch of p.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return APP_COLORS[h % APP_COLORS.length];
}

export function appGlyph(p: { name: string; emoji: string | null }) {
  return p.emoji || p.name.charAt(0).toUpperCase();
}

/** Whole days between two "YYYY-MM-DD" strings (b − a). */
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

/**
 * Consecutive days with at least one test, counting back from today.
 * If you haven't tested yet today, the streak still counts up to yesterday
 * (it isn't broken until the day is over).
 */
export function streak(testedDays: Iterable<string>, today: string) {
  const set = new Set(testedDays);
  const d = new Date(today + "T00:00:00Z");
  if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}
