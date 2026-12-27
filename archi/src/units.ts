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
  const eighths = Math.round(frac * 8);
  const fracText =
    eighths === 0
      ? ""
      : eighths === 1
        ? " 1/8"
        : eighths === 2
          ? " 1/4"
          : eighths === 3
            ? " 3/8"
            : eighths === 4
              ? " 1/2"
              : eighths === 5
                ? " 5/8"
                : eighths === 6
                  ? " 3/4"
                  : eighths === 7
                    ? " 7/8"
                    : "";
  return `${sign}${feet}'-${whole}${fracText}"`;
}

function roundTo(n: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(Number((n * factor).toFixed(6))) / factor;
}

export function round1(n: number): number {
  return roundTo(n, 1);
}

export function round2(n: number): number {
  return roundTo(n, 2);
}

export function escapeHtml(value: string): string {
  return escapeXml(value).replaceAll("'", "&#39;");
}

export function plainHeading(value: string): string {
  return escapeHtml(value).replace(/\s+/g, " ").replace(/[#*_`[\]]/g, "").trim() || "Naamloos project";
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
