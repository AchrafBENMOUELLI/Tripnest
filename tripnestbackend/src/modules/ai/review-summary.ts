/**
 * "What guests say": the reviews of one listing in two sentences plus a few highlights.
 * The model writes; toReviewSummary() keeps only a summary of sensible size and highlights grounded
 * in the reviews (a small model will happily praise a pool nobody mentioned).
 */

export type ReviewInput = { rating: number; comment: string };
export type ReviewSummary = { summary: string; highlights: string[] };

/** Fewer reviews than this: no summary (one review is its own summary). */
export const MIN_REVIEWS = 2;
/** The most recent reviews the summary is written from. */
export const MAX_REVIEWS = 30;

export const reviewSummarySchema = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    highlights: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'highlights'],
} as const;

export const reviewSummaryPrompt = `You summarize the guest reviews of one listing on TripNest, a travel site, for future travelers.

Use only what the reviews say. Never add facts, places or features they don't mention.
- summary: 1 or 2 short, correct English sentences (at most 45 words): what guests liked most, then a
  complaint only if a review mentions one. Write "Guests ...", never "I" or "the reviews".
- highlights: up to 3 things guests praised, 1 to 4 words each, taken from the reviews.

Example.
Reviews:
- 5/5: The view from the terrace is stunning and Leila was so welcoming.
- 4/5: Great breakfast, but the street gets noisy at night.
Answer:
{"summary":"Guests love the stunning terrace view, the warm welcome and the breakfast. One found the street noisy at night.","highlights":["Terrace view","Warm welcome","Great breakfast"]}`;

/** Whitespace of any kind (new lines too) as single spaces. */
const oneLine = (s: string) => s.split(/\s/).filter(Boolean).join(' ');

export function reviewsMessage(title: string, reviews: ReviewInput[]) {
  const lines = reviews.map((r) => `- ${r.rating}/5: ${oneLine(r.comment)}`);
  return [`Listing: ${title}`, '', 'Reviews:', ...lines].join('\n');
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** Word stems of 4+ letters ("views" and "viewing" share "view"). */
const stems = (s: string) => (normalize(s).match(/[a-z]{4,}/g) ?? []).map((w) => w.slice(0, 4));

const MAX_SUMMARY = 320;

/** Stems of words any summary uses ("Guests love...", "some found..."): not facts about the place. */
const GENERIC = new Set(
  ('gues love like lik prai some foun find felt thou also with that this were they them thei have been ' +
    'more most many othe whil woul coul abou just much well good nice grea real very enjo appr ment note ' +
    'over expe high one two few part even mean feel said says')
    .split(' '),
);
/** Share of a summary's own words that must come from the reviews. */
const GROUNDED = 0.6;

/** "Kind hosts." -> "Kind hosts" (a loop, not a regex: no backtracking on long input). */
const withoutEndPunctuation = (s: string) => {
  let end = s.trimEnd().length;
  while (end > 0 && '.!,;:'.includes(s[end - 1])) end--;
  return s.slice(0, end).trim();
};

const CONTRAST = new Set(['but', 'though', 'although', 'however', 'except']);
/** The words of a review before its first "but" / "though": the part saying what the guest liked. */
const beforeContrast = (comment: string) => {
  const words = comment.split(/\s/);
  const stop = words.findIndex((w) => CONTRAST.has(w.toLowerCase().replace(/\W/g, '')));
  return (stop < 0 ? words : words.slice(0, stop)).join(' ');
};

/** Whether the summary talks about what the reviews say, not about things the model made up. */
export function isGrounded(summary: string, reviews: ReviewInput[]): boolean {
  const known = new Set(reviews.flatMap((r) => stems(r.comment)));
  const facts = stems(summary).filter((s) => !GENERIC.has(s));
  return facts.length > 0 && facts.filter((s) => known.has(s)).length / facts.length >= GROUNDED;
}

/** The model's answer, checked; null when there is nothing usable. */
export function toReviewSummary(raw: unknown, reviews: ReviewInput[]): ReviewSummary | null {
  const a = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  let summary = typeof a.summary === 'string' ? oneLine(a.summary) : '';
  if (summary.length > 1 && `"'`.includes(summary[0]) && summary.at(-1) === summary[0]) summary = summary.slice(1, -1).trim();
  if (summary.length > MAX_SUMMARY) {
    // Too long: keep whole sentences that fit.
    const cut = summary.slice(0, MAX_SUMMARY);
    summary = cut.slice(0, cut.lastIndexOf('. ') + 1) || `${cut.slice(0, cut.lastIndexOf(' '))}...`;
  }
  if (summary.length < 20 || /\b(as an ai|i cannot|i can't)\b/i.test(summary)) return null;
  if (!isGrounded(summary, reviews)) return null;

  // Highlights are praise: each of their words must come from what guests liked, the part of a review
  // before "but" / "though" ("Interesting tour, though the group was too big" gives "Interesting tour",
  // never "Big group"), so nothing invented or negative becomes a highlight.
  const liked = new Set(reviews.filter((r) => r.rating >= 3).flatMap((r) => stems(beforeContrast(r.comment))));
  const isPraise = (h: string) => {
    const words = stems(h).filter((s) => !GENERIC.has(s));
    return words.length > 0 && words.every((s) => liked.has(s));
  };
  const seen = new Set<string>();
  const highlights = (Array.isArray(a.highlights) ? a.highlights : [])
    .filter((h): h is string => typeof h === 'string')
    .map(withoutEndPunctuation)
    .filter((h) => h.length >= 3 && h.length <= 40 && h.split(/\s+/).length <= 5)
    .filter(isPraise)
    .map((h) => h.charAt(0).toUpperCase() + h.slice(1))
    .filter((h) => !seen.has(h.toLowerCase()) && seen.add(h.toLowerCase()))
    .slice(0, 3);

  return { summary, highlights };
}
