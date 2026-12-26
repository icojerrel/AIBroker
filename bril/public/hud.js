(function (root) {
  const VIEW_CHARS = 16;
  const VIEW_LINES = 4;

  function positiveInt(value, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return fallback;
    return Math.floor(number);
  }

  function wrapCaption(text, width) {
    const limit = positiveInt(width, VIEW_CHARS);
    const words = String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
    const lines = [];
    let current = "";

    function pushChunk(chunk) {
      let rest = chunk;
      while (rest.length > limit) {
        if (current) {
          lines.push(current);
          current = "";
        }
        lines.push(rest.slice(0, limit));
        rest = rest.slice(limit);
      }
      return rest;
    }

    for (const word of words) {
      const piece = pushChunk(word);
      if (!piece) continue;
      if (!current) {
        current = piece;
      } else if ((current + " " + piece).length <= limit) {
        current += " " + piece;
      } else {
        lines.push(current);
        current = piece;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function visibleLines(text, width, maxLines) {
    const lines = wrapCaption(text, width);
    if (maxLines === 0) return [];
    const count = maxLines == null ? VIEW_LINES : positiveInt(maxLines, VIEW_LINES);
    return lines.slice(-count);
  }

  function formatClock(date) {
    const value = date instanceof Date ? date : new Date(date);
    const hours = String(value.getHours()).padStart(2, "0");
    const minutes = String(value.getMinutes()).padStart(2, "0");
    return hours + ":" + minutes;
  }

  const api = { VIEW_CHARS, VIEW_LINES, wrapCaption, visibleLines, formatClock };
  root.BrilHud = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
