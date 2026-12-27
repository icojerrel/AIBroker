import { DISCLAIMER } from "../types.js";
import { escapeXml } from "../units.js";

export const SHEET_W = 1700;
export const SHEET_H = 1100;

export function sheetSvg(number: string, title: string, projectName: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}" height="${SHEET_H}" viewBox="0 0 ${SHEET_W} ${SHEET_H}" role="img" aria-label="${escapeXml(number)} ${escapeXml(title)}">
  <rect width="100%" height="100%" fill="#f4f0e6"/>
  <rect x="24" y="24" width="${SHEET_W - 48}" height="${SHEET_H - 48}" fill="none" stroke="#1d1a16" stroke-width="2"/>
  <rect x="24" y="24" width="${SHEET_W - 48}" height="36" fill="#7a2e1f"/>
  <text x="40" y="48" fill="#fff8f2" font-family="Georgia, serif" font-size="16">${escapeXml(DISCLAIMER)}</text>
  ${body}
  <rect x="24" y="${SHEET_H - 92}" width="${SHEET_W - 48}" height="68" fill="#ebe4d6" stroke="#1d1a16"/>
  <text x="40" y="${SHEET_H - 62}" font-family="Georgia, serif" font-size="22" fill="#1d1a16">${escapeXml(projectName)}</text>
  <text x="40" y="${SHEET_H - 38}" font-family="Georgia, serif" font-size="16" fill="#1d1a16">${escapeXml(title)}</text>
  <text x="${SHEET_W - 48}" y="${SHEET_H - 48}" text-anchor="end" font-family="Georgia, serif" font-size="28" fill="#1d1a16">${escapeXml(number)}</text>
</svg>`;
}

export function text(x: number, y: number, value: string, size = 14, anchor: "start" | "middle" | "end" = "start"): string {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Georgia, serif" font-size="${size}" fill="#1d1a16">${escapeXml(value)}</text>`;
}

export function line(x1: number, y1: number, x2: number, y2: number, stroke = "#1d1a16", width = 1.5): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}"/>`;
}

export function rect(x: number, y: number, w: number, h: number, fill: string, stroke = "#1d1a16", sw = 1.2): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}
