import { CHALLENGE_TTL_MS, SignInChallenges } from './sign-in-challenges.js';

function setup() {
  const challenges = new SignInChallenges();
  let now = 1_000_000;
  challenges.now = () => now;
  return { challenges, later: (ms: number) => (now += ms) };
}

describe('SignInChallenges', () => {
  it('finds the user behind a challenge until it is spent', () => {
    const { challenges } = setup();
    const token = challenges.create(3);
    expect(challenges.find(token)).toBe(3);
    expect(challenges.find(token)).toBe(3); // a wrong code doesn't use it up
    challenges.spend(token);
    expect(challenges.find(token)).toBeUndefined();
  });

  it('expires after 10 minutes', () => {
    const { challenges, later } = setup();
    const token = challenges.create(3);
    later(CHALLENGE_TTL_MS - 1);
    expect(challenges.find(token)).toBe(3);
    later(1);
    expect(challenges.find(token)).toBeUndefined();
  });

  it('gives a different, unguessable token each time, and knows no others', () => {
    const { challenges } = setup();
    const a = challenges.create(3);
    const b = challenges.create(3);
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(43); // 32 random bytes
    expect(challenges.find('made-up')).toBeUndefined();
  });
});
