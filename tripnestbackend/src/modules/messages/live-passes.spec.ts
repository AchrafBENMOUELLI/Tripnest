import { LivePasses, PASS_TTL_MS } from './live-passes.js';

describe('LivePasses', () => {
  it('works once, for the user it was made for', () => {
    const passes = new LivePasses();
    const pass = passes.create(7, 123);
    expect(passes.spend(pass)).toEqual({ userId: 7, signInEndsAt: 123 });
    expect(passes.spend(pass)).toBeUndefined();
  });

  it('expires after a minute', () => {
    const passes = new LivePasses();
    let now = 1_000;
    passes.now = () => now;
    const pass = passes.create(7, 999_999);
    now += PASS_TTL_MS;
    expect(passes.spend(pass)).toBeUndefined();
  });

  it('refuses anything that is not a pass it made', () => {
    const passes = new LivePasses();
    expect(passes.spend('made-up')).toBeUndefined();
    expect(passes.spend(undefined)).toBeUndefined();
    expect(passes.spend({ pass: 'x' })).toBeUndefined();
  });
});
