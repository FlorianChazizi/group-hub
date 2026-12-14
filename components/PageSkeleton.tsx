/**
 * Grey placeholder shapes shown the INSTANT you tap a tab, while the real page loads.
 * Shaped like the real page (title + cards) so nothing jumps when the data arrives.
 */
export function PageSkeleton({ title, cards = 3 }: { title: string; cards?: number }) {
  return (
    <div aria-busy="true" aria-label={`Loading ${title}`}>
      <section className="hero">
        <h1>{title}</h1>
        <div className="sk-line" style={{ width: "60%" }} />
      </section>
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="card sk-card">
          <div className="card-row">
            <div className="sk-box" />
            <div className="app-body">
              <div className="sk-line" style={{ width: "45%" }} />
              <div className="sk-line" style={{ width: "30%" }} />
            </div>
          </div>
          <div className="sk-line tall" />
        </div>
      ))}
    </div>
  );
}
