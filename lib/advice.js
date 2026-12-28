// Normalise AI advice into a render-safe shape, whatever the model returns:
// summary is always a string; risks/nextSteps are always arrays of strings.
// Handles strings, newline/bullet lists, numbers, nested arrays and objects
// like {risk:"..."}, {action:"..."}, {title:"...", detail:"..."}.

const TEXT_KEYS = ["summary", "text", "title", "description", "detail", "risk", "action", "step", "nextStep", "name", "reason", "message", "recommendation"];

export function toText(value) {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(" ");
  if (typeof value === "object") {
    const parts = TEXT_KEYS.map((k) => toText(value[k])).filter(Boolean);
    if (parts.length) return [...new Set(parts)].join(" — ");
    return Object.values(value).map(toText).filter(Boolean).join(" — ");
  }
  return "";
}

export function toStringArray(value, limit = 8) {
  let items = [];
  if (Array.isArray(value)) items = value.map(toText);
  else if (typeof value === "string") {
    items = value
      .split(/\r?\n+/)
      .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim());
    if (items.length === 1 && items[0].includes(";")) items = items[0].split(";").map((s) => s.trim());
  } else if (value && typeof value === "object") {
    const single = toText(value);
    const values = Object.values(value).map(toText).filter(Boolean);
    // A {risk:"...", detail:"..."} object is one item; a map of items is many.
    items = TEXT_KEYS.some((k) => k in value) || values.length <= 1 ? [single] : values;
  } else if (value != null) items = [toText(value)];
  return [...new Set(items.map((s) => String(s || "").trim()).filter(Boolean))].slice(0, limit);
}

export function normaliseAdvice(input, fallback = {}) {
  const src = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const fb = fallback && typeof fallback === "object" ? fallback : {};
  const summary = toText(src.summary) || toText(fb.summary);
  const risks = toStringArray(src.risks ?? src.risk);
  const nextSteps = toStringArray(src.nextSteps ?? src.next_steps ?? src.steps ?? src.actions);
  const out = {
    mode: typeof src.mode === "string" && src.mode ? src.mode : (typeof fb.mode === "string" && fb.mode ? fb.mode : "mock"),
    summary,
    risks: risks.length ? risks : toStringArray(fb.risks),
    nextSteps: nextSteps.length ? nextSteps : toStringArray(fb.nextSteps),
  };
  const note = toText(src.note) || toText(fb.note);
  if (note) out.note = note;
  return out;
}

export function isUsableAdvice(advice) {
  return Boolean(advice && (advice.summary || advice.risks?.length || advice.nextSteps?.length));
}
