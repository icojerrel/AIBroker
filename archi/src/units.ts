export function sqFt(widthIn: number, depthIn: number): number {
  return (widthIn * depthIn) / 144;
}

export function feetInches(inches: number): string {
  const sign = inches < 0 ? "-" : "";
  const abs = Math.abs(inches);
  const feet = Math.floor(abs / 12);
  const rest = Math.round((abs - feet * 12) * 8) / 8;
  if (rest === 12) return `${sign}${feet + 1}'-0"`;
  const whole = Math.floor(rest);
  const frac = rest - whole;
  const fracText =
    frac === 0 ? "" : frac === 0.5 ? " 1/2" : frac === 0.25 ? " 1/4" : frac === 0.75 ? " 3/4" : ` ${frac}`;
  return `${sign}${feet}'-${whole}${fracText}"`;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
