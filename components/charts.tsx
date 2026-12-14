"use client";

import { useEffect, useRef, useState } from "react";

export type Point = { label: string; full: string; value: number };

/** Measures the container so SVG charts draw crisp at any screen width. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A "nice" axis top: 7 → 8, 23 → 25, 140 → 150. */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const mag = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((s) => s * mag).find((s) => s >= v) ?? v);
}

const PAD = { top: 12, right: 8, bottom: 24, left: 30 };

function Tooltip({ x, width, point, unit }: { x: number; width: number; point: Point; unit: string }) {
  // keep it inside the chart on both edges
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div className="chart-tip" style={{ left }}>
      <span>{point.full}</span>
      <b>
        {point.value.toLocaleString()} {unit}
      </b>
    </div>
  );
}

function Axes({ width, height, max }: { width: number; height: number; max: number }) {
  const plotH = height - PAD.top - PAD.bottom;
  return (
    <g className="axes">
      {[0, 0.5, 1].map((f) => {
        const y = PAD.top + plotH * (1 - f);
        return (
          <g key={f}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} className={f === 0 ? "baseline" : "grid"} />
            <text x={PAD.left - 6} y={y} dy="0.32em" textAnchor="end">
              {Math.round(max * f)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function XLabels({ data, x, height }: { data: Point[]; x: (i: number) => number; height: number }) {
  const idx = [...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])];
  return (
    <g className="axes">
      {idx.map((i) => (
        <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}>
          {data[i].label}
        </text>
      ))}
    </g>
  );
}

/* ---------------- Column chart: one bar per day ---------------- */
export function ColumnChart({ data, unit, height = 180 }: { data: Point[]; unit: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.max(1, Math.min(24, band - 2)); // ≤24px, 2px surface gap between bars
  const cx = (i: number) => PAD.left + band * i + band / 2;

  return (
    <div ref={ref} className="chart" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Column chart, ${data.length} days`}>
          <Axes width={width} height={height} max={max} />
          {data.map((d, i) => {
            if (d.value <= 0) return null; // zero draws nothing
            const h = (d.value / max) * plotH;
            const x = cx(i) - barW / 2;
            const y = PAD.top + plotH - h;
            const r = Math.min(4, barW / 2, h);
            // rounded data-end (top), square at the baseline
            const path = `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${y + h} Z`;
            return <path key={i} d={path} className={"bar" + (hover !== null && hover !== i ? " dim" : "")} />;
          })}
          <XLabels data={data} x={cx} height={height} />
          {/* hit targets: the whole column band, bigger than the bar */}
          {data.map((_, i) => (
            <rect
              key={i}
              x={PAD.left + band * i}
              y={PAD.top}
              width={band}
              height={plotH}
              fill="transparent"
              onPointerEnter={() => setHover(i)}
              onPointerDown={() => setHover(i)}
            />
          ))}
        </svg>
      )}
      {hover !== null && <Tooltip x={cx(hover)} width={width} point={data[hover]} unit={unit} />}
    </div>
  );
}

/* ---------------- Line chart: a running total ---------------- */
export function LineChart({ data, unit, height = 180 }: { data: Point[]; unit: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const plotW = Math.max(0, width - PAD.left - PAD.right - 24); // room for the end label
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length > 1 ? (plotW * i) / (data.length - 1) : 0);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;

  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.value)}`).join(" ");
  const area = `${line} L${x(data.length - 1)},${PAD.top + plotH} L${x(0)},${PAD.top + plotH} Z`;
  const last = data.length - 1;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = Math.round(((px - PAD.left) / plotW) * (data.length - 1));
    setHover(Math.min(Math.max(i, 0), last));
  }

  return (
    <div ref={ref} className="chart" onPointerLeave={() => setHover(null)}>
      {width > 0 && data.length > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Line chart, ${data.length} days`}
          onPointerMove={onMove}
          onPointerDown={onMove}
        >
          <Axes width={width - 24} height={height} max={max} />
          <path d={area} className="area" />
          <path d={line} className="line" />
          {/* end marker + direct label: the current value */}
          <circle cx={x(last)} cy={y(data[last].value)} r={4} className="dot" />
          <text x={x(last) + 8} y={y(data[last].value)} dy="0.32em" className="end-label">
            {data[last].value}
          </text>
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} className="crosshair" />
              <circle cx={x(hover)} cy={y(data[hover].value)} r={4} className="dot" />
            </g>
          )}
          <XLabels data={data} x={x} height={height} />
        </svg>
      )}
      {hover !== null && <Tooltip x={x(hover)} width={width} point={data[hover]} unit={unit} />}
    </div>
  );
}
