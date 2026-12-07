import { LoginAttempts, TooManySignIns } from './login-attempts.js';

/** Sign-in limits: 5 failures per email or 20 per address lock for a minute. A fake clock, so nothing waits. */
function setup() {
  const attempts = new LoginAttempts();
  let now = Date.UTC(2027, 0, 1);
  attempts.now = () => now;
  const later = (ms: number) => (now += ms);
  const fail = (email: string, address = '203.0.113.7', times = 1) => {
    for (let i = 0; i < times; i++) attempts.failed(email, address);
  };
  const waitFor = (email: string, address = '203.0.113.7') => {
    try {
      attempts.check(email, address);
      return 0;
    } catch (e) {
      if (e instanceof TooManySignIns) return e.retryAfter;
      throw e;
    }
  };
  return { attempts, later, fail, waitFor };
}

describe('LoginAttempts', () => {
  it('locks an email on its 5th failure, for 60 seconds', () => {
    const { fail, waitFor, later } = setup();
    fail('sami@test.tn', undefined, 4);
    expect(waitFor('sami@test.tn')).toBe(0);
    fail('sami@test.tn');
    expect(waitFor('sami@test.tn')).toBe(60);
    later(45_500);
    expect(waitFor('sami@test.tn')).toBe(15); // rounded up
    later(14_500);
    expect(waitFor('sami@test.tn')).toBe(0);
  });

  it('gives 5 fresh tries once the lock is over', () => {
    const { fail, waitFor, later } = setup();
    fail('sami@test.tn', undefined, 5);
    later(60_000);
    fail('sami@test.tn', undefined, 4);
    expect(waitFor('sami@test.tn')).toBe(0);
    fail('sami@test.tn');
    expect(waitFor('sami@test.tn')).toBe(60);
  });

  it('forgets failures older than 15 minutes', () => {
    const { fail, waitFor, later } = setup();
    fail('sami@test.tn', undefined, 4);
    later(15 * 60_000 + 1);
    fail('sami@test.tn');
    expect(waitFor('sami@test.tn')).toBe(0);
  });

  it('a success clears the email, and emails are counted case-insensitively', () => {
    const { attempts, fail, waitFor } = setup();
    fail('Sami@Test.tn ', undefined, 4);
    attempts.succeeded('sami@test.tn');
    fail('sami@test.tn', undefined, 4);
    expect(waitFor('SAMI@test.tn')).toBe(0);
    fail('SAMI@TEST.TN');
    expect(waitFor('sami@test.tn')).toBe(60);
  });

  it("a locked email doesn't lock other emails", () => {
    const { fail, waitFor } = setup();
    fail('sami@test.tn', undefined, 5);
    expect(waitFor('host@test.tn')).toBe(0);
  });

  it('locks an address after 20 failures, whatever the emails', () => {
    const { fail, waitFor } = setup();
    for (let i = 0; i < 19; i++) fail(`guess${i}@test.tn`, '198.51.100.4');
    expect(waitFor('new@test.tn', '198.51.100.4')).toBe(0);
    fail('guess19@test.tn', '198.51.100.4');
    expect(waitFor('new@test.tn', '198.51.100.4')).toBe(60);
    expect(waitFor('new@test.tn', '198.51.100.5')).toBe(0); // another address
  });
});
