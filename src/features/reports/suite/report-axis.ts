/** The ends of the axis: round numbers, never more than six. */
export function axisTicks(top: number, whole = false): number[] {
  if (top <= 0) return [0, 1];
  const rough = whole ? Math.max(1, top / 5) : top / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = (whole ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map((unit) => unit * power).find((unit) => unit >= rough) ?? 10 * power;
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, index) => Number((index * step).toPrecision(12)));
}
