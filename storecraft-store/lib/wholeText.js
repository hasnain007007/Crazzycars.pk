/**
 * Text saved with a length limit can stop in the middle of a word ("Physical shop in Gujran").
 * Show it up to its last finished sentence; if there is none, up to the last whole word with "…".
 */
export function wholeText(value) {
  const text = String(value || "").trim();
  if (!text || /[.!?…:)\]"”’*%\u{1F300}-\u{1FAFF}]$/u.test(text)) return text;
  const ends = [...text.matchAll(/[.!?](?=\s)/g)].filter((m) => !/\b(Rs|No|vs|approx|e\.g|i\.e)$/i.test(text.slice(0, m.index)));
  const end = ends.at(-1);
  // Short labels ("Pack of 2 mirror covers") are complete without a full stop.
  if (text.length < 60) return text;
  if (end && end.index >= 40) return text.slice(0, end.index + 1);
  return `${text.replace(/[\s,;–—-]*\S*$/, "")}…`;
}
