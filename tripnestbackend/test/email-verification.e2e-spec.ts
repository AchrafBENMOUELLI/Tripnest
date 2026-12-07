import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AutomationEventsService } from '../src/modules/automation/automation-events.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, inDays, PASSWORD, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';

/**
 * Confirming the email given at sign-up, through the real API: the link sent at sign-up (caught where
 * the API hands it to n8n), what an unconfirmed account can't do, one use per link, expiry and "Send again".
 */
describe('Email verification (feature)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const UNCONFIRMED = 'Confirm your email first: open the link we sent you, or ask for a new one.';
  const INVALID = 'This confirmation link is invalid or has expired. Ask for a new one.';
  const stay = { listingId: 4, startDate: inDays(40), endDate: inDays(42), guests: 2 };
  const listing = { type: 'STAY', title: 'Small room', description: 'A simple, quiet room.', price: 50, destinationId: 1 };
  /** Every link the API sent, in order, with its language. */
  let sent: { userId: number; link: string; lang: string }[];

  const tokenOf = (link: string) => new URL(link).searchParams.get('token')!;
  const lastToken = () => tokenOf(sent.at(-1)!.link);

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    prisma = app.get(PrismaService);
    const events = app.get(AutomationEventsService);
    vi.spyOn(events, 'verifyEmail').mockImplementation(async (userId, link, lang) => {
      sent.push({ userId, link, lang });
    });
  });
  beforeEach(() => {
    sent = [];
  });
  afterAll(() => app.close());

  it('sends a link at sign-up, in the language of the website, and signs in right away', async () => {
    const { body } = await http()
      .post('/auth/register')
      .send({ email: 'leila@test.tn', password: PASSWORD, firstName: 'Leila', lastName: 'B', lang: 'ar' })
      .expect(201);
    expect(body.user).toMatchObject({ email: 'leila@test.tn', emailVerifiedAt: null });
    expect(sent).toEqual([{ userId: body.user.id, link: expect.stringMatching(/\/verify-email\?token=[\w-]{40,}$/), lang: 'ar' }]);
    await http().get('/auth/me').set('Authorization', `Bearer ${body.accessToken}`).expect(200);

    // Only the hash is stored
    const row = await prisma.emailVerification.findFirstOrThrow({ where: { userId: body.user.id } });
    expect(row.tokenHash).not.toBe(lastToken());
  });

  it("an unconfirmed traveler can't book, and can once the link is opened (same token, no new sign-in)", async () => {
    const auth = await signUp(app, 'nadia@test.tn', 'TRAVELER', { verified: false });
    const refused = await http().post('/bookings').set('Authorization', auth).send(stay).expect(403);
    expect(refused.body.message).toBe(UNCONFIRMED);
    // Browsing and favorites still work
    await http().put('/users/me/favorites/4').set('Authorization', auth).expect((res) => expect(res.status).toBeLessThan(300));

    // The link works without being signed in (it may be opened on a phone)
    await http().post('/auth/verify-email').send({ token: lastToken() }).expect(200, { message: 'Your email is confirmed.' });
    const { body: me } = await http().get('/auth/me').set('Authorization', auth).expect(200);
    expect(me.emailVerifiedAt).toEqual(expect.any(String));
    await http().post('/bookings').set('Authorization', auth).send(stay).expect(201);
  });

  it("an unconfirmed host can't publish a listing until the link is opened", async () => {
    const auth = await signUp(app, 'hamza@test.tn', 'PROVIDER', { verified: false });
    const refused = await http().post('/listings').set('Authorization', auth).send(listing).expect(403);
    expect(refused.body.message).toBe(UNCONFIRMED);
    await http().post('/auth/verify-email').send({ token: lastToken() }).expect(200);
    await http().post('/listings').set('Authorization', auth).send(listing).expect(201);
  });

  it('each link works once, and not after 24 hours', async () => {
    await signUp(app, 'once@test.tn', 'TRAVELER', { verified: false });
    const token = lastToken();
    await http().post('/auth/verify-email').send({ token }).expect(200);
    const again = await http().post('/auth/verify-email').send({ token }).expect(400);
    expect(again.body.message).toBe(INVALID);
    await http().post('/auth/verify-email').send({ token: 'x'.repeat(43) }).expect(400);
    await http().post('/auth/verify-email').send({ token: 'short' }).expect(400);

    const auth = await signUp(app, 'late@test.tn', 'TRAVELER', { verified: false });
    const late = lastToken();
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'late@test.tn' } });
    await prisma.emailVerification.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await http().post('/auth/verify-email').send({ token: late }).expect(400);
    expect(expired.body.message).toBe(INVALID);
    const { body: me } = await http().get('/auth/me').set('Authorization', auth).expect(200);
    expect(me.emailVerifiedAt).toBeNull();
  });

  it('"Send again": once a minute, in the language asked, and the new link works', async () => {
    const auth = await signUp(app, 'again@test.tn', 'TRAVELER', { verified: false });
    await http().post('/auth/verify-email/resend').send({}).expect(401);

    // The sign-up link was sent a moment ago
    const soon = await http().post('/auth/verify-email/resend').set('Authorization', auth).send({ lang: 'fr' }).expect(429);
    expect(soon.body.message).toMatch(/^A link was just sent\. You can ask for a new one in \d+ seconds\.$/);
    expect(Number(soon.headers['retry-after'])).toBeGreaterThan(0);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'again@test.tn' } });
    await prisma.emailVerification.updateMany({ where: { userId: user.id }, data: { createdAt: new Date(Date.now() - 2 * 60_000) } });
    await http()
      .post('/auth/verify-email/resend')
      .set('Authorization', auth)
      .send({ lang: 'fr' })
      .expect(200, { message: 'A new link is on its way. Check your inbox.' });
    expect(sent.at(-1)).toMatchObject({ userId: user.id, lang: 'fr' });
    await http().post('/auth/verify-email/resend').set('Authorization', auth).send({ lang: 'xx' }).expect(400);

    await http().post('/auth/verify-email').send({ token: lastToken() }).expect(200);
    const done = await http().post('/auth/verify-email/resend').set('Authorization', auth).send({}).expect(409);
    expect(done.body.message).toBe('Your email is already confirmed.');
  });

  it('accounts from the seed are already confirmed', async () => {
    const { body } = await http().get('/auth/me').set('Authorization', await signIn(app, SEED.traveler)).expect(200);
    expect(body.emailVerifiedAt).toEqual(expect.any(String));
  });
});
