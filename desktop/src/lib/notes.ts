// Release notes, from latest.json or desktop/whats-new.txt, as a few short lines of plain text.
// latest.json is not signed, so nothing in it is ever shown as HTML or a link.

/** As a few plain lines: bullets and blank lines dropped, each line cut short. */
export function parseNotes(body: string | undefined | null): string[] {
  if (!body) return [];
  return String(body)
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim())
    .filter((l) => l && !/^in development\b/i.test(l))
    .slice(0, 8)
    .map((l) => (l.length > 140 ? l.slice(0, 137).trimEnd() + "…" : l));
}

