import { reviewsMessage, toReviewSummary } from './review-summary.js';

/** "What guests say": only a sensible summary and highlights the reviews support reach the page. */
const reviews = [
  { rating: 5, comment: 'Amazing view over the sea and very kind hosts.' },
  { rating: 4, comment: 'Lovely terrace for breakfast, a bit noisy at night.' },
];

const otherReviews = [
  { rating: 4, comment: 'Lovely place, just a bit hard to find the first time.' },
  { rating: 3, comment: 'Nice spot, but the room was smaller than expected.' },
];

describe('toReviewSummary', () => {
  it('keeps the summary and the highlights the reviews talk about', () => {
    const answer = { summary: 'Guests love the sea view and the kind hosts. Some found it noisy at night.', highlights: ['Sea view', 'kind hosts.', 'Breakfast terrace'] };
    expect(toReviewSummary(answer, reviews)).toEqual({
      summary: 'Guests love the sea view and the kind hosts. Some found it noisy at night.',
      highlights: ['Sea view', 'Kind hosts', 'Breakfast terrace'],
    });
  });

  it('drops highlights nobody mentioned, duplicates, and anything past three', () => {
    const answer = { summary: 'Guests love the view and the kind hosts.', highlights: ['Infinity pool', 'Free parking', 'Sea view', 'sea view', 'Kind hosts', 'Terrace', 'Quiet nights'] };
    expect(toReviewSummary(answer, reviews)?.highlights).toEqual(['Sea view', 'Kind hosts', 'Terrace']);
  });

  it('drops highlights that are sentences rather than short tags', () => {
    const answer = { summary: 'Guests love the view and the kind hosts.', highlights: ['The view over the sea was amazing at sunset every day', 42, null] };
    expect(toReviewSummary(answer, reviews)?.highlights).toEqual([]);
  });

  it('shortens a long summary to whole sentences', () => {
    const long = `Guests love the sea view. ${'The hosts are kind and the terrace is lovely for breakfast. '.repeat(10)}`;
    const { summary } = toReviewSummary({ summary: long, highlights: [] }, reviews)!;
    expect(summary.length).toBeLessThanOrEqual(320);
    expect(summary.endsWith('.')).toBe(true);
  });

  it('never turns a complaint into a highlight', () => {
    // Real answer from llama3.2: two of its "highlights" were the complaints.
    const tour = [
      { rating: 4, comment: 'Very interesting, though the meeting point was hard to find.' },
      { rating: 3, comment: 'Interesting tour, though the group was too big.' },
    ];
    const answer = { summary: 'Guests found the tour interesting, but one had trouble finding the meeting point.', highlights: ['Interesting tour', 'Meeting point', 'Big group'] };
    expect(toReviewSummary(answer, tour)?.highlights).toEqual(['Interesting tour']);
  });

  it('drops a highlight that only borrows one word from the reviews', () => {
    // "Lovely patio": "lovely" is in a review, "patio" only in the listing's title.
    const answer = { summary: 'Guests love the view and the kind hosts.', highlights: ['Lovely patio', 'Lovely terrace'] };
    expect(toReviewSummary(answer, reviews)?.highlights).toEqual(['Lovely terrace']);
  });

  it('gives nothing when the summary talks about things no review mentions', () => {
    // Real answers from llama3.2 for listings whose reviews said none of this.
    expect(toReviewSummary({ summary: 'Guests love sea view, kind hosts, good location.', highlights: [] }, otherReviews)).toBeNull();
    expect(toReviewSummary({ summary: 'Guests love vibrant murals, Kind hosts, Unforgettable breakfast', highlights: [] }, otherReviews)).toBeNull();
  });

  it('gives nothing for an empty, tiny or refusing answer', () => {
    expect(toReviewSummary({ summary: '', highlights: ['Sea view'] }, reviews)).toBeNull();
    expect(toReviewSummary({ summary: 'Nice.' }, reviews)).toBeNull();
    expect(toReviewSummary({ summary: 'As an AI, I cannot summarize these reviews properly.' }, reviews)).toBeNull();
    expect(toReviewSummary('nonsense', reviews)).toBeNull();
  });

  it('lists each review with its rating for the model', () => {
    expect(reviewsMessage('Dar Fatma', reviews)).toBe(
      'Listing: Dar Fatma\n\nReviews:\n- 5/5: Amazing view over the sea and very kind hosts.\n- 4/5: Lovely terrace for breakfast, a bit noisy at night.',
    );
  });
});
