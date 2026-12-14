import { lastDays, requireUserId, toDay, today } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ACTIVE_WINDOW,
  MISSING_AFTER,
  TARGET_DAYS,
  TARGET_TESTERS,
  daysBetween,
} from "@/lib/testing";
import { AppIcon } from "@/components/AppIcon";
import { CopyButton } from "@/components/CopyButton";
import { ColorSwatches } from "@/components/ColorSwatches";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { addProject, deleteProject, setFocus, updateProject } from "../actions";

export default async function MyApps() {
  const userId = await requireUserId(); // cookie only, no database trip
  const day = today();
  const days = lastDays(day, TARGET_DAYS); // oldest → today
  const activeSince = days[days.length - ACTIVE_WINDOW];

  // All three queries in ONE parallel round (they used to run one after another)
  const [projects, testers, firstTests] = await Promise.all([
  db.project.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      tests: { where: { day: { gte: days[0] } }, select: { userId: true, day: true } },
      feedback: {
        where: { day: { gte: days[0] } },
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true } } },
      },
    },
  }),
    db.user.findMany({
      where: { id: { not: userId } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, playEmail: true },
    }),
    // the first day anyone tested each of my apps = when its 14-day clock started
    db.appTest.groupBy({ by: ["projectId"], where: { project: { userId } }, _min: { day: true } }),
  ]);
  const firstDay = new Map(firstTests.map((f) => [f.projectId, f._min.day]));
  const playEmail = (t: (typeof testers)[number]) => t.playEmail || t.email;
  const allEmails = testers.map(playEmail).join(", ");

  return (
    <>
      <section className="hero">
        <h1>My apps</h1>
        <p className="muted">Share your app, then follow who tests it every day.</p>
      </section>

      <details className="card add-app" open={projects.length === 0}>
        <summary className="card-title">➕ Add an app</summary>
        <ActionForm action={addProject} success="App added. It's now on everyone's Today list" reset className="stack">
          <input name="name" placeholder="App name" maxLength={80} required />
          <input name="url" inputMode="url" placeholder="Testing link (Play Store opt-in URL)" required />
          <div className="form-row">
            <input name="emoji" placeholder="Emoji (optional) 🎮" maxLength={8} className="emoji-input" />
          </div>
          <ColorSwatches />
          <SubmitButton>Add app</SubmitButton>
        </ActionForm>
      </details>

      <section className="card">
        <div className="card-row">
          <h2 className="card-title">Tester emails ({testers.length})</h2>
          <CopyButton text={allEmails} label="Copy all" />
        </div>
        <p className="hint">Paste into Play Console → Testing → Closed testing → Testers (email list).</p>
        {testers.length === 0 && <p className="muted small">Nobody else has joined yet.</p>}
      </section>

      {projects.map((p) => {
        const started = firstDay.get(p.id);
        const testingDay = started ? Math.min(daysBetween(started, day) + 1, 999) : 0;
        const activeTesters = new Set(p.tests.filter((t) => t.day >= activeSince).map((t) => t.userId)).size;
        const ready = testingDay >= TARGET_DAYS && activeTesters >= TARGET_TESTERS;
        const testedToday = new Set(p.tests.filter((t) => t.day === day).map((t) => t.userId));
        const appAgeDays = daysBetween(toDay(p.createdAt), day);

        const rows = testers
          .map((t) => {
            const mine = p.tests.filter((x) => x.userId === t.id).map((x) => x.day);
            const tested = new Set(mine);
            const last = mine.sort().at(-1);
            const missing =
              appAgeDays >= MISSING_AFTER && (!last || daysBetween(last, day) >= MISSING_AFTER);
            return { t, tested, last, missing, today: testedToday.has(t.id) };
          })
          // who needs attention first: missing → not yet today → done today
          .sort((a, b) => Number(b.missing) - Number(a.missing) || Number(a.today) - Number(b.today));

        const needs = [
          testingDay < TARGET_DAYS && `${TARGET_DAYS - testingDay} more ${TARGET_DAYS - testingDay === 1 ? "day" : "days"}`,
          activeTesters < TARGET_TESTERS && `${TARGET_TESTERS - activeTesters} more active testers`,
        ].filter(Boolean);

        return (
          <section key={p.id} className="card">
            <div className="card-row">
              <AppIcon project={p} />
              <div className="app-body">
                <strong>{p.name}</strong>
                <a href={p.url} target="_blank" rel="noreferrer" className="small ellipsis">
                  {p.url.replace(/^https?:\/\//, "")}
                </a>
              </div>
            </div>

            <div className={"badge " + (ready ? "ready" : "pending")}>
              {ready ? "✓ Ready for production access" : `⏳ ${needs.join(" · ")}`}
            </div>

            <div className="stat-row">
              <div className="stat">
                <b>
                  {testedToday.size}/{testers.length}
                </b>
                <span>tested today</span>
              </div>
              <div className="stat">
                <b>
                  {Math.min(testingDay, TARGET_DAYS)}/{TARGET_DAYS}
                </b>
                <span>days of testing</span>
              </div>
              <div className="stat">
                <b>
                  {activeTesters}/{TARGET_TESTERS}
                </b>
                <span>active testers</span>
              </div>
            </div>

            <ActionForm action={setFocus} success="Testers will see this on Today" className="focus-form">
              <input type="hidden" name="id" value={p.id} />
              <input
                name="focus"
                defaultValue={p.focus ?? ""}
                maxLength={140}
                placeholder="🎯 What should testers try today?"
                aria-label="What should testers try today?"
              />
              <SubmitButton className="btn small">Save</SubmitButton>
            </ActionForm>

            <div className="timeline-head">
              <span className="muted small">Testers · last {TARGET_DAYS} days</span>
              <span className="muted small">today ›</span>
            </div>
            <ul className="tester-list">
              {rows.map(({ t, tested, last, missing, today: ok }) => (
                <li key={t.id} className={missing ? "missing" : ""}>
                  <span className={"check" + (ok ? " ok" : "")} aria-label={ok ? "Tested today" : "Not yet today"}>
                    {ok ? "✓" : ""}
                  </span>
                  <div className="tester">
                    <span className="ellipsis">{playEmail(t)}</span>
                    <span className="muted small">
                      {t.name}
                      {missing && (last ? ` · last tested ${daysBetween(last, day)}d ago` : " · hasn't tested yet")}
                    </span>
                    <span className="dots" aria-label={`${tested.size} of ${TARGET_DAYS} days`}>
                      {days.map((d) => (
                        <i key={d} className={tested.has(d) ? "on" : ""} />
                      ))}
                    </span>
                  </div>
                  {missing && (
                    <a
                      className="btn small secondary nudge"
                      href={`mailto:${t.email}?subject=${encodeURIComponent(`Quick reminder: ${p.name}`)}&body=${encodeURIComponent(
                        `Hi ${t.name.split(" ")[0]}! Could you open ${p.name} today? I need daily testers for Google Play. Thanks!\n\n${p.url}`,
                      )}`}
                    >
                      Nudge
                    </a>
                  )}
                </li>
              ))}
            </ul>

            {p.feedback.length > 0 && (
              <div className="feedback">
                <h3 className="small-title">Feedback ({p.feedback.length})</h3>
                {p.feedback.map((f) => (
                  <div key={f.id} className="feedback-item">
                    <span className="muted small">
                      {f.user.name} · {f.day === day ? "today" : f.day}
                    </span>
                    <p>{f.content}</p>
                  </div>
                ))}
              </div>
            )}

            <details className="more">
              <summary>Edit app</summary>
              <ActionForm action={updateProject} success="App updated" className="stack">
                <input type="hidden" name="id" value={p.id} />
                <input name="name" defaultValue={p.name} maxLength={80} required />
                <input name="url" defaultValue={p.url} inputMode="url" required />
                <input
                  name="emoji"
                  defaultValue={p.emoji ?? ""}
                  placeholder="Emoji (optional)"
                  maxLength={8}
                  className="emoji-input"
                />
                <ColorSwatches selected={p.color} />
                <SubmitButton>Save changes</SubmitButton>
              </ActionForm>
              <ActionForm
                action={deleteProject}
                success="App removed"
                confirm={`Remove ${p.name}? Its testing history and feedback are deleted too.`}
              >
                <input type="hidden" name="id" value={p.id} />
                <SubmitButton className="link danger small">Remove app</SubmitButton>
              </ActionForm>
            </details>
          </section>
        );
      })}
    </>
  );
}
