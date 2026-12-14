import { lastDays, requireUserId, today } from "@/lib/auth";
import { db } from "@/lib/db";
import { appColor, appGlyph, streak } from "@/lib/testing";

export default async function Members() {
  const myId = await requireUserId(); // cookie only, no database trip
  const day = today();
  const since = lastDays(day, 120)[0];

  const [users, testDays] = await Promise.all([
    db.user.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        projects: {
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true, url: true, color: true, emoji: true },
        },
        _count: { select: { appTests: { where: { day } } } }, // apps this member tested today
      },
    }),
    // one row per (member, day) they tested anything → streaks
    db.appTest.findMany({
      where: { day: { gte: since } },
      select: { userId: true, day: true },
      distinct: ["userId", "day"],
    }),
  ]);

  const daysByUser = new Map<string, string[]>();
  for (const t of testDays) daysByUser.set(t.userId, [...(daysByUser.get(t.userId) ?? []), t.day]);

  return (
    <>
      <section className="hero">
        <h1>Members</h1>
        <p className="muted">
          {users.length} {users.length === 1 ? "person" : "people"} in the group
        </p>
      </section>

      {users.map((u) => {
        const s = streak(daysByUser.get(u.id) ?? [], day);
        return (
          <div key={u.id} className={"card" + (u.id === myId ? " mine" : "")}>
            <div className="card-row">
              <span className="avatar">{u.name.charAt(0).toUpperCase()}</span>
              <div className="app-body">
                <strong>
                  {u.name}
                  {u.id === myId && <span className="muted"> (you)</span>}
                </strong>
                <a href={`mailto:${u.email}`} className="small ellipsis">
                  {u.email}
                </a>
              </div>
              <div className="pills">
                <span className="pill" title="Apps tested today">
                  ✓ {u._count.appTests}
                </span>
                {s > 0 && (
                  <span className="pill streak-pill" title="Days in a row">
                    🔥 {s}
                  </span>
                )}
              </div>
            </div>

            {u.projects.length > 0 ? (
              <div className="chips">
                {u.projects.map((p) => (
                  <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="chip">
                    <span className="chip-icon" style={{ background: appColor(p) }}>
                      {appGlyph(p)}
                    </span>
                    {p.name} ↗
                  </a>
                ))}
              </div>
            ) : (
              <p className="muted small">No apps yet</p>
            )}
          </div>
        );
      })}
    </>
  );
}
