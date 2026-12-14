/**
 * Review check: holds back reviews that are insulting or spam until an admin looks at them.
 * - Links and email addresses are caught by code (linkReason), with or without the AI.
 * - The local AI reads the rest. It only proposes: toVerdict() keeps a flag only when the model
 *   quotes the words that break the rules, and those words really are in the review.
 * An honest bad review (dirty room, rude host, 1 star) is not insulting: it stays published.
 */

export type ReviewVerdict = { flagged: false } | { flagged: true; reason: string };

export const reviewCheckSchema = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ok', 'insulting', 'spam'] },
    quote: { type: 'string' },
  },
  required: ['verdict', 'quote'],
} as const;

export const reviewCheckPrompt = `You check guest reviews before they appear on TripNest, a travel site.

Answer with a verdict and a quote:
- "insulting": the review insults or threatens a person (slurs, swear words aimed at someone, hate, threats).
- "spam": the review is an advert or has nothing to do with the stay (selling something, "contact me", random text).
- "ok": everything else. Honest complaints are ok, even harsh ones with 1 star:
  "dirty room", "the host was rude", "worst trip ever, never again" are all ok.
- quote: the exact words of the review that are insulting or spam, copied letter for letter. "" when ok.

Examples.
Review (1/5): The room was dirty and the host was rude. Never again.
Answer: {"verdict":"ok","quote":""}
Review (1/5): The host is a stupid idiot, I hope his place burns.
Answer: {"verdict":"insulting","quote":"stupid idiot, I hope his place burns"}
Review (5/5): Cheap watches for sale, write to me on WhatsApp!
Answer: {"verdict":"spam","quote":"Cheap watches for sale"}`;

export function reviewMessage(rating: number, comment: string) {
  return `Review (${rating}/5): ${comment.split(/\s/).filter(Boolean).join(' ')}`;
}

const URL_START = /\bhttps?:\/\/|\bwww\.\S/i;
const DOMAIN_ENDINGS = new Set(['com', 'net', 'org', 'io', 'shop', 'xyz', 'info', 'biz', 'ru', 'tn', 'ma', 'fr']);
const LABEL = /^[\w-]+$/;

/**
 * A web address ("deals.shop") or an email address ("ali@mail.tn") in one word.
 * Plain code rather than one big regex: a regex searching for these anywhere in the text
 * slows down badly on long tricky input; this reads each word once.
 */
function isAddress(word: string): boolean {
  const at = word.indexOf('@');
  if (at > 0) {
    const domain = word.slice(at + 1).split('.');
    return domain.length >= 2 && domain.slice(0, 2).every((label) => LABEL.test(label));
  }
  const labels = word.split('.');
  return labels.some((label, i) => i > 0 && LABEL.test(labels[i - 1]) && DOMAIN_ENDINGS.has(label.toLowerCase()));
}

/** Reviews can't carry links or email addresses: that's how spam brings people elsewhere. */
export function linkReason(comment: string): string | null {
  const hasLink = URL_START.test(comment) || comment.split(/[^\w.@+-]+/).some(isAddress);
  return hasLink ? 'Contains a link or an email address' : null;
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const REASONS = { insulting: 'The local AI found it insulting', spam: 'The local AI found it looks like spam' } as const;

/** The model's answer as a verdict. Anything unusable or not backed by a real quote counts as "ok". */
export function toVerdict(answer: unknown, comment: string): ReviewVerdict {
  if (!answer || typeof answer !== 'object') return { flagged: false };
  const { verdict, quote } = answer as { verdict?: unknown; quote?: unknown };
  if (verdict !== 'insulting' && verdict !== 'spam') return { flagged: false };
  if (typeof quote !== 'string') return { flagged: false };
  const words = normalize(quote);
  if (words.length < 3 || !normalize(comment).includes(words)) return { flagged: false };
  return { flagged: true, reason: `${REASONS[verdict]}: "${quote.trim()}"` };
}
