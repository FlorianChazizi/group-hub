import type { Metadata } from "next";
import { lastDays, requireAdmin, toDay, today } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ACTIVE_WINDOW,
  TARGET_DAYS,
  TARGET_TESTERS,
  appColor,
  appGlyph,
  daysBetween,
  streak,
} from "@/lib/testing";
import { ColumnChart, LineChart, type Point } from "@/components/charts";
import { CopyButton } from "@/components/CopyButton";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { deleteUser, setRole } from "./actions";

export const metadata: Metadata = { title: "Admin · Group Hub" };

const RANGE = 30; // days shown in the charts

export default async function AdminDashboard() {
  const admin = await requireAdmin(); // non-admins get a 404
  const day = today();
  const days = lastDays(day, RANGE);
  const from = days[0];
  const activeSince = days[days.length - ACTIVE_WINDOW];
  const weekSince = days[days.length - 7];
  const twoWeeksSince = days[days.length - 14];

  const [users, tests, projects, firstTests, feedback14, pushUsers] = await Promise.all([
    db.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        playEmail: true,
        role: true,
        createdAt: true,
        _count: { select: { projects: true } },
      },
    }),
    db.appTest.findMany({ where: { day: { gte: from } }, select: { userId: true, projectId: true, day: true } }),
    db.project.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, color: true, emoji: true, user: { select: { name: true } } },
    }),
    db.appTest.groupBy({ by: ["projectId"], _min: { day: true } }),
    db.feedback.count({ where: { day: { gte: twoWeeksSince } } }),
    db.pushSub.findMany({ select: { userId: true }, distinct: ["userId"] }),
  ]);

  /* ---------- numbers ---------- */
  const testsByDay = new Map<string, number>();
  for (const t of tests) testsByDay.set(t.day, (testsByDay.get(t.day) ?? 0) + 1);
  const todayCount = testsByDay.get(day) ?? 0;
  const yesterdayCount = testsByDay.get(days[days.length - 2]) ?? 0;
  const delta = todayCount - yesterdayCount;
  const activeWeek = new Set(tests.filter((t) => t.day >= weekSince).map((t) => t.userId)).size;

  const short = (d: string) =>
    new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const long = (d: string) =>
    new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  const testsSeries: Point[] = days.map((d) => ({ label: short(d), full: long(d), value: testsByDay.get(d) ?? 0 }));

  // members over time: everyone who had joined by the end of each day
  const joinDays = users.map((u) => toDay(u.createdAt)).sort();
  const membersSeries: Point[] = days.map((d) => ({
    label: short(d),
    full: long(d),
    value: joinDays.filter((j) => j <= d).length,
  }));

  /* ---------- per member ---------- */
  const rows = users.map((u) => {
    const mine = tests.filter((t) => t.userId === u.id);
    const myDays = [...new Set(mine.map((t) => t.day))];
    return {
      ...u,
      tests14: mine.filter((t) => t.day >= twoWeeksSince).length,
      lastActive: myDays.sort().at(-1) ?? null,
      streak: streak(myDays, day),
      push: pushUsers.some((p) => p.userId === u.id),
    };
  });
  const topTesters = [...rows].filter((r) => r.tests14 > 0).sort((a, b) => b.tests14 - a.tests14).slice(0, 8);
  const topMax = topTesters[0]?.tests14 ?? 1;

  /* ---------- per app: readiness ---------- */
  const firstDay = new Map(firstTests.map((f) => [f.projectId, f._min.day]));
  const apps = projects
    .map((p) => {
      const started = firstDay.get(p.id);
      const testingDay = started ? daysBetween(started, day) + 1 : 0;
      const active = new Set(tests.filter((t) => t.projectId === p.id && t.day >= activeSince).map((t) => t.userId)).size;
      return { ...p, testingDay, active, ready: testingDay >= TARGET_DAYS && active >= TARGET_TESTERS };
    })
    .sort((a, b) => Number(b.ready) - Number(a.ready) || b.active - a.active);

  const lastActiveLabel = (d: string | null) =>
    !d ? "Never" : d === day ? "Today" : daysBetween(d, day) === 1 ? "Yesterday" : `${daysBetween(d, day)}d ago`;

  return (
    <div className="admin">
      <section className="hero">
        <p className="eyebrow">Admin</p>
        <h1>Dashboard</h1>
        <p className="muted">Everything happening in the group, last {RANGE} days.</p>
      </section>

      {/* ---------- hero figure + stat tiles ---------- */}
      <section className="card hero-card">
        <span className="tile-label">Tests today</span>
        <span className="hero-figure">{todayCount}</span>
        <span className={"delta " + (delta > 0 ? "up" : delta < 0 ? "down" : "flat")}>
          {delta > 0 ? "▲" : delta < 0 ? "▼" : "■"} {delta > 0 ? "+" : ""}
          {delta} vs yesterday
        </span>
      </section>

      <section className="tiles">
        <Tile label="Members" value={users.length} />
        <Tile label="Active this week" value={activeWeek} hint={`of ${users.length}`} />
        <Tile label="Apps" value={projects.length} hint={`${apps.filter((a) => a.ready).length} ready`} />
        <Tile label="Feedback (14d)" value={feedback14} />
        <Tile label="Reminders on" value={pushUsers.length} hint="members" />
        <Tile label="Admins" value={users.filter((u) => u.role === "ADMIN").length} />
      </section>

      {/* ---------- charts ---------- */}
      <section className="card">
        <h2 className="card-title">Tests per day</h2>
        <p className="muted small">Every “tested today” across all apps</p>
        <ColumnChart data={testsSeries} unit="tests" />
        <TableView
          head={["Day", "Tests"]}
          rows={[...testsSeries].reverse().map((p) => [p.full, p.value])}
        />
      </section>

      <section className="card">
        <h2 className="card-title">Members over time</h2>
        <p className="muted small">Total members at the end of each day</p>
        <LineChart data={membersSeries} unit="members" />
        <TableView
          head={["Day", "Members"]}
          rows={[...membersSeries].reverse().map((p) => [p.full, p.value])}
        />
      </section>

      <section className="card">
        <h2 className="card-title">Top testers</h2>
        <p className="muted small">Apps tested in the last 14 days</p>
        {topTesters.length === 0 ? (
          <p className="muted small">No tests yet.</p>
        ) : (
          <ul className="hbars">
            {topTesters.map((r) => (
              <li key={r.id} title={`${r.name}: ${r.tests14} tests`}>
                <span className="hbar-label ellipsis">{r.name}</span>
                <span className="hbar-track">
                  <span className="hbar" style={{ width: `${(r.tests14 / topMax) * 100}%` }} />
                </span>
                <span className="hbar-value">{r.tests14}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">App readiness</h2>
        <p className="muted small">
          Toward {TARGET_TESTERS} active testers × {TARGET_DAYS} days
        </p>
        {apps.length === 0 && <p className="muted small">No apps yet.</p>}
        <ul className="readiness">
          {apps.map((a) => (
            <li key={a.id}>
              <span className="chip-icon" style={{ background: appColor(a) }}>
                {appGlyph(a)}
              </span>
              <div className="app-body">
                <div className="readiness-head">
                  <strong className="ellipsis">{a.name}</strong>
                  <span className={"status " + (a.ready ? "good" : "pending")}>
                    {a.ready ? "✓ Ready" : "◷ Testing"}
                  </span>
                </div>
                <span className="muted small">by {a.user.name}</span>
                <Meter label="Days" value={Math.min(a.testingDay, TARGET_DAYS)} max={TARGET_DAYS} />
                <Meter label="Active testers" value={Math.min(a.active, TARGET_TESTERS)} max={TARGET_TESTERS} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- members table ---------- */}
      <section className="card">
        <div className="card-row">
          <h2 className="card-title">All members ({users.length})</h2>
          <CopyButton text={users.map((u) => u.email).join(", ")} label="Copy emails" />
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Play email</th>
                <th>Role</th>
                <th className="num">Apps</th>
                <th className="num">Tests 14d</th>
                <th className="num">Streak</th>
                <th>Last active</th>
                <th>Joined</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const isMe = u.id === admin.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="member-cell">
                        <span className="avatar sm">{u.name.charAt(0).toUpperCase()}</span>
                        <div className="tester">
                          <strong className="ellipsis">
                            {u.name}
                            {isMe && <span className="muted"> (you)</span>}
                          </strong>
                          <a href={`mailto:${u.email}`} className="small ellipsis">
                            {u.email}
                          </a>
                        </div>
                      </div>
                    </td>
                    <td className="small">{u.playEmail ?? <span className="muted">same</span>}</td>
                    <td>
                      <span className={"role " + u.role.toLowerCase()}>{u.role === "ADMIN" ? "Admin" : "User"}</span>
                    </td>
                    <td className="num">{u._count.projects}</td>
                    <td className="num">{u.tests14}</td>
                    <td className="num">{u.streak ? `🔥 ${u.streak}` : "–"}</td>
                    <td className="small">{lastActiveLabel(u.lastActive)}</td>
                    <td className="small">{short(toDay(u.createdAt))}</td>
                    <td>
                      {!isMe && (
                        <div className="row-actions">
                          <ActionForm
                            action={setRole}
                            success={u.role === "ADMIN" ? `${u.name} is now a user` : `${u.name} is now an admin`}
                            confirm={u.role === "ADMIN" ? undefined : `Make ${u.name} an admin? They'll see this dashboard and can manage members.`}
                          >
                            <input type="hidden" name="userId" value={u.id} />
                            <input type="hidden" name="role" value={u.role === "ADMIN" ? "USER" : "ADMIN"} />
                            <SubmitButton className="btn small secondary">
                              {u.role === "ADMIN" ? "Make user" : "Make admin"}
                            </SubmitButton>
                          </ActionForm>
                          <ActionForm
                            action={deleteUser}
                            success={`${u.name} removed`}
                            confirm={`Remove ${u.name}? Their apps, tests and feedback are deleted too. This can't be undone.`}
                          >
                            <input type="hidden" name="userId" value={u.id} />
                            <SubmitButton className="link danger small">Remove</SubmitButton>
                          </ActionForm>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="tile">
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value.toLocaleString()}</span>
      {hint && <span className="tile-hint">{hint}</span>}
    </div>
  );
}

/** Thin progress bar with its numbers beside it (never color alone). */
function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="meter" title={`${label}: ${value} of ${max}`}>
      <span className="meter-label">{label}</span>
      <span className="meter-track">
        <span className="meter-fill" style={{ width: `${(value / max) * 100}%` }} />
      </span>
      <span className="meter-value">
        {value}/{max}
      </span>
    </div>
  );
}

/** Every chart's numbers, as a table: the accessible fallback. */
function TableView({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="table-view">
      <summary>View as table</summary>
      <div className="table-wrap">
        <table className="data-table compact">
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={h} className={i ? "num" : ""}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} className={j ? "num" : ""}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
