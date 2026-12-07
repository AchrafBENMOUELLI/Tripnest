/**
 * A column chart's value axis: clean round ticks (1, 2, 2.5 or 5 times a power of ten), from a
 * bottom at or under 0 to a top at or over the largest value, with 0 always on a tick.
 * chartScale([120, 480, -150]) -> { bottom: -200, top: 600, ticks: [-200, 0, 200, 400, 600] }
 */
export function chartScale(values: number[], targetTicks = 4) {
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  if (max === min) return { bottom: 0, top: 1, ticks: [0] };

  const raw = (max - min) / targetTicks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const n = raw / magnitude;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * magnitude;

  const bottom = Math.floor(min / step) * step;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let i = 0; bottom + i * step <= top + step / 1e6; i++) ticks.push(roundOff(bottom + i * step));
  return { bottom: roundOff(bottom), top: roundOff(top), ticks };
}

/** 0.30000000000000004 -> 0.3 */
const roundOff = (v: number) => Math.round(v * 1e6) / 1e6 || 0;

/** Where a value sits, as a share of the axis from the bottom (0 to 1). */
export function share(value: number, scale: { bottom: number; top: number }) {
  return (value - scale.bottom) / (scale.top - scale.bottom);
}
