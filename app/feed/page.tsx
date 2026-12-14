import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, lastDays, requireUserId, today } from "@/lib/auth";
import { db } from "@/lib/db";
import { streak } from "@/lib/testing";
import { AppIcon } from "@/components/AppIcon";
import { TestControls } from "@/components/TestControls";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { InstallCard } from "@/components/Pwa";
import { sendFeedback } from "../actions";

export default async function Today() {
  const userId = await requireUserId(); // cookie only, no database trip
  const day = today();
  const since = lastDays(day, 120)[0];

  // Everything in ONE parallel round: the user's name (shared with the top bar), apps, streak days
  const [user, projects, myTestDays] = await Promise.all([
    getUser(),
    db.project.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { name: true } },
        tests: { where: { day }, select: { userId: true } }, // only TODAY's → resets daily
      },
    }),
    db.appTest.findMany({
      where: { userId, day: { gte: since } },
      select: { day: true },
      distinct: ["day"],
    }),
  ]);
  if (!user) redirect("/login"); // account was deleted

  const testedByMe = (p: (typeof projects)[number]) => p.tests.some((t) => t.userId === user.id);
  // Your to-do list: untested apps first, tested ones sink to the bottom
  const others = projects
    .filter((p) => p.userId !== user.id)
    .sort((a, b) => Number(testedByMe(a)) - Number(testedByMe(b)));
  const mine = projects.filter((p) => p.userId === user.id);
  const testedCount = others.filter(testedByMe).length;
  const allDone = others.length > 0 && testedCount === others.length;
  const myStreak = streak(myTestDays.map((d) => d.day), day);

  const prettyDay = new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  return (
    <>
      <section className="hero">
        <p className="eyebrow">{prettyDay}</p>
        <div className="hero-row">
          <h1>Hi {user.name.split(" ")[0]} 👋</h1>
          {myStreak > 0 && (
            <span className="streak" title="Days in a row you tested at least one app">
              🔥 {myStreak} {myStreak === 1 ? "day" : "days"}
            </span>
          )}
        </div>
        {others.length > 0 ? (
          <>
            <p className="muted">
              You tested <strong>{testedCount}</strong> of {others.length} apps today
            </p>
            <div className="progress">
              <span style={{ width: `${(testedCount / others.length) * 100}%` }} />
            </div>
          </>
        ) : (
          <p className="muted">No apps from others yet. Invite your group!</p>
        )}
      </section>

      <InstallCard />

      {allDone && (
        <div className="card celebrate">
          <span className="big-emoji">🎉</span>
          <div>
            <strong>All done for today!</strong>
            <p className="muted small">
              {myStreak > 1 ? `That's ${myStreak} days in a row. ` : ""}See you tomorrow.
            </p>
          </div>
        </div>
      )}

      {others.length > 0 && (
        <section>
          <h2 className="section-title">Apps to test</h2>
          <p className="hint">Tap “Open app”. It’s marked as tested for you.</p>
          {others.map((p) => {
            const done = testedByMe(p);
            return (
              <div key={p.id} className={"card app" + (done ? " done" : "")}>
                <AppIcon project={p} />
                <div className="app-body">
                  <strong>{p.name}</strong>
                  <span className="muted small">by {p.user.name}</span>
                  {p.focus && (
                    <p className="focus">
                      <span aria-hidden="true">🎯</span> {p.focus}
                    </p>
                  )}
                  <TestControls projectId={p.id} url={p.url} tested={done} count={p.tests.length} />

                  <details className="more">
                    <summary>Send feedback · How to join</summary>
                    <ActionForm action={sendFeedback} success="Feedback sent" reset className="stack">
                      <input type="hidden" name="projectId" value={p.id} />
                      <textarea
                        name="content"
                        rows={2}
                        maxLength={500}
                        placeholder={`Tell ${p.user.name.split(" ")[0]} what you found…`}
                        required
                      />
                      <SubmitButton className="btn small">Send feedback</SubmitButton>
                    </ActionForm>
                    <ol className="steps">
                      <li>
                        Make sure your <Link href="/profile">Play Store email</Link> is the Gmail on your phone.
                      </li>
                      <li>Open the app link and tap <b>Become a tester</b> (or accept the invite).</li>
                      <li>Install it from the Play Store. It can take a few minutes to appear.</li>
                      <li>Keep it installed for 14 days and open it daily.</li>
                    </ol>
                  </details>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {mine.length > 0 && (
        <section>
          <h2 className="section-title">Your apps today</h2>
          {mine.map((p) => (
            <Link key={p.id} href="/me" className="card app mine linked">
              <AppIcon project={p} />
              <div className="app-body">
                <strong>{p.name}</strong>
                <span className="muted small">
                  {p.tests.length} {p.tests.length === 1 ? "tester" : "testers"} today · details ›
                </span>
              </div>
            </Link>
          ))}
        </section>
      )}

      {mine.length === 0 && (
        <Link href="/me" className="card linked cta">
          <strong>➕ Add your app</strong>
          <span className="muted small">Share your testing link so the group can test it.</span>
        </Link>
      )}
    </>
  );
}
