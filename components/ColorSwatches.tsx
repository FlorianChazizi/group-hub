import { APP_COLORS } from "@/lib/testing";

/** A row of color circles (radio buttons), plus "auto". Works without JavaScript. */
export function ColorSwatches({ selected }: { selected?: string | null }) {
  return (
    <fieldset className="swatches">
      <legend className="muted small">Color</legend>
      <label className="swatch auto" title="Automatic">
        <input type="radio" name="color" value="" defaultChecked={!selected} />
        <span>Auto</span>
      </label>
      {APP_COLORS.map((c) => (
        <label key={c} className="swatch" title={c}>
          <input type="radio" name="color" value={c} defaultChecked={selected === c} />
          <span style={{ background: c }} />
        </label>
      ))}
    </fieldset>
  );
}
