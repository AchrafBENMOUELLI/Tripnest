import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, PASSWORD, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';
import { previousCode, totp } from './support/totp.js';

/**
 * Two-step sign-in through the real API: turning it on with an authenticator app's code,
 * signing in with a code or a recovery code, turning it off, the lock after wrong codes,
 * and an admin turning it off. Codes are computed from the secret like an app would (support/totp.ts).
 */
describe('Two-step sign-in (feature)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());
  const WRONG = '000000';

  /** Signs up, turns two-step sign-in on (with the code of the previous 30 s, see previousCode), returns what a user keeps. */
  async function userWithApp(email: string) {
    const auth = await signUp(app, email);
    const { body } = await http().post('/auth/two-factor/setup').set('Authorization', auth).expect(200);
    const confirmed = await http().post('/auth/two-factor/confirm').set('Authorization', auth).send({ code: await previousCode(body.secret) }).expect(200);
    return { auth, secret: body.secret as string, recoveryCodes: confirmed.body.recoveryCodes as string[] };
  }

  const startSignIn = async (email: string) => {
    const { body } = await http().post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    return body as { twoFactorRequired?: boolean; challenge?: string; accessToken?: string };
  };

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('turns on with the first code from the app and shows 10 recovery codes once', async () => {
    const auth = await signUp(app, 'nour@test.tn');
    await http().get('/auth/two-factor').set('Authorization', auth).expect(200, { enabled: false, recoveryCodesLeft: 0 });

    const setup = await http().post('/auth/two-factor/setup').set('Authorization', auth).expect(200);
    expect(setup.body.uri).toMatch(/^otpauth:\/\/totp\/TripNest:nour%40test\.tn\?secret=[A-Z2-7]+&issuer=TripNest/);
    // Not on until a code proves the app works
    await http().get('/auth/two-factor').set('Authorization', auth).expect(200, { enabled: false, recoveryCodesLeft: 0 });

    const wrong = await http().post('/auth/two-factor/confirm').set('Authorization', auth).send({ code: WRONG }).expect(400);
    expect(wrong.body.message).toBe("That code isn't right. Check the code in your app and try again.");
    await http().post('/auth/two-factor/confirm').set('Authorization', auth).send({ code: 'abc' }).expect(400);

    const ok = await http().post('/auth/two-factor/confirm').set('Authorization', auth).send({ code: await previousCode(setup.body.secret) }).expect(200);
    expect(ok.body.recoveryCodes).toHaveLength(10);
    expect(new Set(ok.body.recoveryCodes).size).toBe(10);
    await http().get('/auth/two-factor').set('Authorization', auth).expect(200, { enabled: true, recoveryCodesLeft: 10 });

    await http().post('/auth/two-factor/setup').set('Authorization', auth).expect(409);
    const { body: bell } = await http().get('/notifications').set('Authorization', auth).expect(200);
    expect(bell.items[0]).toMatchObject({ type: 'TWO_FACTOR_ON', link: '/profile' });
  });

  it('asks for the code after the right password: the password alone gives no session', async () => {
    const { secret } = await userWithApp('salma@test.tn');
    const first = await startSignIn('salma@test.tn');
    expect(first).toEqual({ twoFactorRequired: true, challenge: expect.any(String) });
    expect(first.accessToken).toBeUndefined();

    const wrong = await http().post('/auth/login/code').send({ challenge: first.challenge, code: WRONG }).expect(401);
    expect(wrong.body.message).toBe("That code isn't right. Check the code in your app and try again.");

    const { body } = await http().post('/auth/login/code').send({ challenge: first.challenge, code: totp(secret) }).expect(200);
    expect(body.user).toMatchObject({ email: 'salma@test.tn' });
    expect(body.user.passwordHash).toBeUndefined();
    await http().get('/auth/me').set('Authorization', `Bearer ${body.accessToken}`).expect(200);

    // A challenge works for one sign-in only
    const again = await http().post('/auth/login/code').send({ challenge: first.challenge, code: totp(secret, 1) }).expect(401);
    expect(again.body.message).toBe('This sign-in has expired. Enter your email and password again.');
    await http().post('/auth/login/code').send({ challenge: 'made-up', code: totp(secret, 1) }).expect(401);
  });

  it('still refuses a wrong password first, without saying whether two-step sign-in is on', async () => {
    await userWithApp('yasmine@test.tn');
    const { body } = await http().post('/auth/login').send({ email: 'yasmine@test.tn', password: 'wrong-password' }).expect(401);
    expect(body.message).toBe('Invalid email or password');
  });

  it('accepts each recovery code once, in place of the app', async () => {
    const { auth, recoveryCodes } = await userWithApp('omar@test.tn');
    const { challenge } = await startSignIn('omar@test.tn');
    await http().post('/auth/login/code').send({ challenge, recoveryCode: recoveryCodes[0].toUpperCase() }).expect(200);
    const second = await startSignIn('omar@test.tn');
    await http().post('/auth/login/code').send({ challenge: second.challenge, recoveryCode: recoveryCodes[0] }).expect(401);
    await http().get('/auth/two-factor').set('Authorization', auth).expect(200, { enabled: true, recoveryCodesLeft: 9 });
  });

  it('makes new recovery codes after a code, and the old ones stop working', async () => {
    const { auth, recoveryCodes } = await userWithApp('ines@test.tn');
    await http().post('/auth/two-factor/recovery-codes').set('Authorization', auth).send({ code: WRONG }).expect(400);
    const { body } = await http().post('/auth/two-factor/recovery-codes').set('Authorization', auth).send({ recoveryCode: recoveryCodes[0] }).expect(200);
    expect(body.recoveryCodes).toHaveLength(10);
    const { challenge } = await startSignIn('ines@test.tn');
    await http().post('/auth/login/code').send({ challenge, recoveryCode: recoveryCodes[1] }).expect(401);
    await http().post('/auth/login/code').send({ challenge, recoveryCode: body.recoveryCodes[0] }).expect(200);
  });

  it('turns off only with a code; then the password alone signs in again', async () => {
    const { auth, secret } = await userWithApp('adam@test.tn');
    await http().post('/auth/two-factor/disable').set('Authorization', auth).send({}).expect(400);
    await http().post('/auth/two-factor/disable').set('Authorization', auth).send({ code: WRONG }).expect(400);
    await http().post('/auth/two-factor/disable').set('Authorization', auth).send({ code: totp(secret) }).expect(200, { enabled: false });
    await http().get('/auth/two-factor').set('Authorization', auth).expect(200, { enabled: false, recoveryCodesLeft: 0 });
    expect(await startSignIn('adam@test.tn')).toMatchObject({ accessToken: expect.any(String) });
    await http().post('/auth/two-factor/disable').set('Authorization', auth).send({ code: totp(secret, 1) }).expect(400);
    const { body: bell } = await http().get('/notifications').set('Authorization', auth).expect(200);
    expect(bell.items[0]).toMatchObject({ type: 'TWO_FACTOR_OFF', data: {} });
  });

  it('locks the codes after 5 wrong ones, even the right code', async () => {
    const { secret } = await userWithApp('rania@test.tn');
    const { challenge } = await startSignIn('rania@test.tn');
    for (let i = 0; i < 4; i++) await http().post('/auth/login/code').send({ challenge, code: WRONG }).expect(401);
    const locked = await http().post('/auth/login/code').send({ challenge, code: WRONG }).expect(429);
    expect(locked.body.message).toBe('Too many wrong codes. Wait 15 minutes, then try again.');
    await http().post('/auth/login/code').send({ challenge, code: totp(secret) }).expect(429);
  });

  it('lets an admin turn it off for someone who lost their phone and codes', async () => {
    await userWithApp('lost@test.tn');
    const admin = await signIn(app, SEED.admin);
    const { body: users } = await http().get('/users').set('Authorization', admin).expect(200);
    const lost = users.find((u: { email: string }) => u.email === 'lost@test.tn');
    expect(lost.twoFactor).toBe(true);
    expect(users.find((u: { email: string }) => u.email === SEED.traveler).twoFactor).toBe(false);

    const traveler = await signIn(app, SEED.traveler);
    await http().delete(`/users/${lost.id}/two-factor`).set('Authorization', traveler).expect(403);
    await http().delete(`/users/${lost.id}/two-factor`).set('Authorization', admin).expect(204);
    await http().delete(`/users/${lost.id}/two-factor`).set('Authorization', admin).expect(409);
    await http().delete('/users/9999/two-factor').set('Authorization', admin).expect(404);
    await http().delete('/users/1/two-factor').set('Authorization', admin).expect(400); // their own: from the profile, with a code

    const back = await startSignIn('lost@test.tn');
    expect(back.accessToken).toEqual(expect.any(String));
    const { body: bell } = await http().get('/notifications').set('Authorization', `Bearer ${back.accessToken}`).expect(200);
    expect(bell.items[0]).toMatchObject({ type: 'TWO_FACTOR_OFF', data: { by: 'admin' } });
  });

  it('forgets the app, codes and wrong tries when the account is deleted', async () => {
    await userWithApp('gone@test.tn');
    const admin = await signIn(app, SEED.admin);
    const { body: users } = await http().get('/users').set('Authorization', admin).expect(200);
    const gone = users.find((u: { email: string }) => u.email === 'gone@test.tn');
    await http().delete(`/users/${gone.id}`).set('Authorization', admin).expect(204);
    const prisma = app.get(PrismaService);
    const userId = String(gone.id);
    expect(await prisma.mfaAuthenticator.count({ where: { userId } })).toBe(0);
    expect(await prisma.mfaRecoveryCode.count({ where: { userId } })).toBe(0);
  });

  it('needs a signed-in user for every two-step route except the sign-in step', async () => {
    await http().get('/auth/two-factor').expect(401);
    await http().post('/auth/two-factor/setup').expect(401);
    await http().post('/auth/two-factor/confirm').send({ code: '123456' }).expect(401);
    await http().post('/auth/login/code').send({ challenge: 'x' }).expect(400);
  });
});
