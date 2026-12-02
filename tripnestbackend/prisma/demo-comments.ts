// Demo review comments, used by seed-demo.ts.
// Comments by listing type and rating; reviews pick from them in turn. Stays talk about rooms and hosts,
// experiences about guides and the outing, so "What guests say" has real material to summarize.
export const COMMENTS: Record<'STAY' | 'EXPERIENCE', Record<number, string[]>> = {
  STAY: {
    5: [
      'Spotless, beautifully decorated and the host thought of everything.',
      'Better than the photos. Breakfast on the terrace was unforgettable.',
      'Warm welcome, great advice for restaurants, and a very quiet night.',
      'The bed was so comfortable and the view at sunrise was stunning.',
      'Everything was perfect, we already want to come back next year.',
    ],
    4: [
      'Lovely place, just a bit hard to find the first time.',
      'Very good value. The wifi was slow but who cares with that view.',
      'Comfortable and clean, the street can be noisy in the evening.',
      'Great location and a kind host. The shower pressure was weak.',
    ],
    3: ['Nice spot, but the room was smaller than expected.', 'Good location, but the bathroom needed a clean.'],
  },
  EXPERIENCE: {
    5: [
      'The highlight of our trip. Our guide was passionate and funny.',
      'So well organized, and the guide knew every story behind every street.',
      'Unforgettable! Small group, great pace and delicious food along the way.',
      'Our guide made the kids laugh the whole time. Worth every dinar.',
      'Amazing views and a guide who really loves his region.',
    ],
    4: [
      'Great experience overall, a little rushed at the end.',
      'Very interesting, though the meeting point was hard to find.',
      'Fun and well explained. Bring water, it gets very hot.',
      'Lovely guide and good food, the bus ride was long.',
    ],
    3: ['Interesting tour, though the group was too big.', 'Nice idea, but it started late and felt rushed.'],
  },
};
