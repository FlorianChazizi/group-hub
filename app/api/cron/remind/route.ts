import { db } from "@/lib/db";
import { today } from "@/lib/auth";
import { pushEnabled, sendToUser } from "@/lib/push";

/*
 * Called once a day by Vercel Cron (see vercel.json).
 * Sends each member with notifications on: "N apps are waiting for your test today".
 * Members who already tested everything get nothing.
 *
 * Vercel adds "Authorization: Bearer <CRON_SECRET>" automatically when CRON_SECRET is set.
 * To try it locally:  curl -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/remind
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!pushEnabled()) return Response.json({ sent: 0, reason: "VAPID keys missing" });

  const day = today();
  const [users, projects] = await Promise.all([
    db.user.findMany({ where: { pushSubs: { some: {} } }, select: { id: true } }),
    db.project.findMany({ select: { id: true, userId: true, tests: { where: { day }, select: { userId: true } } } }),
  ]);

  let sent = 0;
  for (const u of users) {
    const waiting = projects.filter(
      (p) => p.userId !== u.id && !p.tests.some((t) => t.userId === u.id),
    ).length;
    if (waiting === 0) continue;
    sent += await sendToUser(u.id, {
      title: "Your testers are counting on you",
      body: waiting === 1 ? "1 app is waiting for your test today." : `${waiting} apps are waiting for your test today.`,
      url: "/feed",
    });
  }
  return Response.json({ sent });
}
