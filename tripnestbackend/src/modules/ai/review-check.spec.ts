import { linkReason, reviewMessage, toVerdict } from './review-check.js';

/** What the review check holds back, and what it must leave alone (honest bad reviews). */
describe('linkReason', () => {
  it.each([
    'Book directly on http://cheap-riads.example and save 20%',
    'Visit www.bestdeals.shop for more',
    'Great stay, more photos on mytravels.com/djerba',
    'Write to me at karim.deals@gmail.com',
    'Cheaper on Sub.Domain.Example.COM, trust me',
    'Contact: ali+trips@mail.co.uk',
  ])('holds a review with a link or an email address: %s', (comment) => {
    expect(linkReason(comment)).toBe('Contains a link or an email address');
  });

  it.each([
    'The view was stunning. We stayed 3.5 days and loved it.',
    'Dirty room, rude host... never again!',
    'Le petit-déjeuner était excellent, merci Leila.',
    'Bring water, e.g. two bottles. The shopping street is close.',
    'Ask the host @ the desk, she knows everything',
  ])('leaves an ordinary review alone: %s', (comment) => {
    expect(linkReason(comment)).toBeNull();
  });

  it('stays fast on long tricky input (no slow regex)', () => {
    const tricky = 'a.'.repeat(50_000) + '!';
    const started = performance.now();
    expect(linkReason(tricky)).toBeNull();
    linkReason(`x@${tricky}`);
    linkReason(`www${tricky}`);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe('toVerdict', () => {
  const comment = 'The host is a stupid idiot and the room was dirty.';

  it('flags when the model quotes words that are in the review (case and punctuation aside)', () => {
    expect(toVerdict({ verdict: 'insulting', quote: 'Stupid idiot' }, comment)).toEqual({
      flagged: true,
      reason: 'The local AI found it insulting: "Stupid idiot"',
    });
    expect(toVerdict({ verdict: 'spam', quote: 'cheap watches for sale!' }, 'Cheap watches for sale, call me')).toMatchObject({
      flagged: true,
      reason: expect.stringContaining('spam'),
    });
  });

  it('keeps the review when the model says ok', () => {
    expect(toVerdict({ verdict: 'ok', quote: '' }, comment)).toEqual({ flagged: false });
  });

  it("keeps the review when the model's quote isn't in it: a flag needs evidence", () => {
    expect(toVerdict({ verdict: 'insulting', quote: 'I hope his place burns' }, comment)).toEqual({ flagged: false });
    expect(toVerdict({ verdict: 'insulting', quote: '' }, comment)).toEqual({ flagged: false });
    expect(toVerdict({ verdict: 'spam', quote: 'a' }, comment)).toEqual({ flagged: false });
  });

  it('keeps the review when the answer is unusable', () => {
    for (const answer of [null, 'insulting', {}, { verdict: 'rude', quote: 'stupid idiot' }, { verdict: 'spam', quote: 42 }]) {
      expect(toVerdict(answer, comment)).toEqual({ flagged: false });
    }
  });
});

describe('reviewMessage', () => {
  it('puts the rating and the comment on one line', () => {
    expect(reviewMessage(2, 'Too noisy.\n\nWould not   return.')).toBe('Review (2/5): Too noisy. Would not return.');
  });
});
