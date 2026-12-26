const { test } = require("node:test");
const assert = require("node:assert/strict");
const { wrapCaption, visibleLines, formatClock, VIEW_CHARS } = require("../public/hud.js");

test("wraps Dutch captions to the prism width", () => {
  const lines = wrapCaption("De ondertitel blijft binnen het prisma.", VIEW_CHARS);
  assert.ok(lines.length >= 2);
  for (const line of lines) assert.ok(line.length <= VIEW_CHARS);
  assert.equal(lines.join(" "), "De ondertitel blijft binnen het prisma.");
});

test("hard-breaks a word that is wider than the display", () => {
  const lines = wrapCaption("supercalifragilistic", 8);
  assert.deepEqual(lines, ["supercal", "ifragili", "stic"]);
});

test("keeps only the last visible lines", () => {
  const text = "een twee drie vier vijf zes zeven acht negen tien elf twaalf";
  const lines = visibleLines(text, 10, 3);
  assert.deepEqual(lines, ["zeven acht", "negen tien", "elf twaalf"]);
});

test("formats a local clock", () => {
  assert.equal(formatClock(new Date(2026, 11, 26, 9, 5)), "09:05");
});

test("empty caption stays empty", () => {
  assert.deepEqual(wrapCaption("   "), []);
  assert.deepEqual(visibleLines(""), []);
});

test("rejects a non-positive wrap width instead of looping", () => {
  const lines = wrapCaption("abcdefghij", 0);
  assert.ok(lines.length > 0);
  for (const line of lines) assert.ok(line.length <= VIEW_CHARS);
});

test("maxLines zero hides every line", () => {
  assert.deepEqual(visibleLines("een twee drie", 10, 0), []);
});
