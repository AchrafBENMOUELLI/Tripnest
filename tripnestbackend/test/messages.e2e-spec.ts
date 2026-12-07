import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, inDays, resetDatabase, SEED, signIn, signUp } from './support/test-app.js';
import { testEnv } from './support/test-env.js';

/**
 * Messages between a booking's traveler and its host, through the real API: the routes, the live
 * connection (real socket.io clients), and what the n8n "unread messages" workflow is given.
 * Seed booking 1: the seed traveler at the seed host's listing.
 */
describe('Messages (feature)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let url: string;
  let traveler: string;
  let host: string;
  let admin: string;
  const open: Socket[] = [];
  const http = () => request(app.getHttpServer());
  const key = { 'x-automation-key': testEnv.AUTOMATION_API_KEY };
  const BOOKING = 1;

  /** A live connection for this signed-in user, through a one-use pass like the website. */
  async function connect(auth: string) {
    const { body } = await http().post('/messages/live-pass').set('Authorization', auth).expect(200);
    const socket = io(`${url}/live`, { auth: { pass: body.pass }, transports: ['websocket'], reconnection: false, forceNew: true });
    open.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    return { socket, pass: body.pass as string };
  }

  /** The next `event` on this socket, or a failure after `ms`. */
  const next = <T>(socket: Socket, event: string, ms = 2000) =>
    new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no ${event} within ${ms} ms`)), ms);
      socket.once(event, (data: T) => {
        clearTimeout(timer);
        resolve(data);
      });
    });

  /** Collects every `event` this socket gets, to check later that nothing arrived. */
  const record = (socket: Socket, event: string) => {
    const got: unknown[] = [];
    socket.on(event, (d) => got.push(d));
    return got;
  };

  const send = (auth: string, text: string, id = BOOKING) => http().post(`/bookings/${id}/messages`).set('Authorization', auth).send({ text });

  beforeAll(async () => {
    resetDatabase();
    app = await createTestApp();
    await app.listen(0); // a real port, for the sockets
    url = `http://localhost:${((app.getHttpServer() as Server).address() as AddressInfo).port}`;
    prisma = app.get(PrismaService);
    [traveler, host, admin] = await Promise.all([signIn(app, SEED.traveler), signIn(app, SEED.provider), signIn(app, SEED.admin)]);
  });
  afterEach(() => {
    for (const s of open.splice(0)) s.disconnect();
  });
  afterAll(() => app.close());

  it('only the traveler and the host can read and write (anyone else: 404)', async () => {
    await http().get(`/bookings/${BOOKING}/messages`).expect(401);
    await http().get(`/bookings/${BOOKING}/messages`).set('Authorization', admin).expect(404);
    await send(admin, 'hello').expect(404);
    await send(traveler, 'hello', 9999).expect(404);
    await send(traveler, '   ').expect(400);
    await send(traveler, 'x'.repeat(2001)).expect(400);
  });

  it('a message reaches the inbox and the unread count; opening it shows "Seen" to the sender', async () => {
    const { body: sent } = await send(traveler, 'Hi Karim, where do I get the keys?').expect(201);
    expect(sent).toMatchObject({ body: 'Hi Karim, where do I get the keys?', readAt: null });

    await http().get('/messages/unread-count').set('Authorization', host).expect(200, { count: 1 });
    await http().get('/messages/unread-count').set('Authorization', traveler).expect(200, { count: 0 });
    const { body: inbox } = await http().get('/messages').set('Authorization', host).expect(200);
    expect(inbox[0]).toMatchObject({ bookingId: BOOKING, side: 'host', unread: 1, other: { firstName: 'Sami' }, lastMessage: { body: sent.body } });
    expect(JSON.stringify(inbox)).not.toContain('passwordHash');

    const { body: thread } = await http().get(`/bookings/${BOOKING}/messages`).set('Authorization', host).expect(200);
    expect(thread).toMatchObject({ side: 'host', canWrite: true, hasMore: false, booking: { id: BOOKING, traveler: { firstName: 'Sami' } } });
    expect(thread.messages.at(-1)).toMatchObject({ id: sent.id, senderId: thread.booking.traveler.id });

    await http().post(`/bookings/${BOOKING}/messages/read`).set('Authorization', host).expect(200, { read: 1 });
    await http().get('/messages/unread-count').set('Authorization', host).expect(200, { count: 0 });
    const { body: after } = await http().get(`/bookings/${BOOKING}/messages`).set('Authorization', traveler).expect(200);
    expect(after.messages.at(-1).readAt).toEqual(expect.any(String));
  });

  it('pushes messages, "typing" and "Seen" live, to the two people only', async () => {
    const t = await connect(traveler);
    const h = await connect(host);
    const a = await connect(admin);
    const adminGot = ['message', 'typing', 'read', 'unread'].map((e) => record(a.socket, e));

    const arriving = next<{ bookingId: number; message: { body: string } }>(h.socket, 'message');
    const unread = next<{ count: number }>(h.socket, 'unread');
    const ownCopy = next(t.socket, 'message'); // the sender's other tabs
    await send(traveler, 'On my way!').expect(201);
    expect(await arriving).toMatchObject({ bookingId: BOOKING, message: { body: 'On my way!' } });
    expect(await unread).toEqual({ count: 1 });
    await ownCopy;

    const typing = next(h.socket, 'typing');
    t.socket.emit('typing', { bookingId: BOOKING });
    expect(await typing).toEqual({ bookingId: BOOKING, userId: expect.any(Number) });

    const seen = next<{ bookingId: number }>(t.socket, 'read');
    await http().post(`/bookings/${BOOKING}/messages/read`).set('Authorization', host).expect(200);
    expect(await seen).toMatchObject({ bookingId: BOOKING });

    // Someone else typing about a booking that isn't theirs reaches nobody
    a.socket.emit('typing', { bookingId: BOOKING });
    await new Promise((r) => setTimeout(r, 200));
    expect(adminGot.flat()).toEqual([]);
  });

  it('a live connection needs a fresh pass: used, made-up or missing ones are refused', async () => {
    const { pass } = await connect(traveler);
    for (const auth of [{ pass }, { pass: 'made-up' }, {}]) {
      const socket = io(`${url}/live`, { auth, transports: ['websocket'], reconnection: false, forceNew: true });
      open.push(socket);
      const error = await new Promise<Error>((resolve) => socket.once('connect_error', resolve));
      expect(error.message).toBe('unauthorized');
    }
    await http().post('/messages/live-pass').expect(401);
  });

  it("closes a deleted account's live connection", async () => {
    const auth = await signUp(app, 'leaving@test.tn');
    const { socket } = await connect(auth);
    const closed = next(socket, 'disconnect');
    const { body: users } = await http().get('/users').set('Authorization', admin).expect(200);
    const id = users.find((u: { email: string }) => u.email === 'leaving@test.tn').id;
    await http().delete(`/users/${id}`).set('Authorization', admin).expect((res) => expect(res.status).toBeLessThan(300));
    await closed;
  });

  it('refuses new messages 30 days after the stay, but the history stays readable', async () => {
    const old = await prisma.booking.create({
      data: { userId: 3, listingId: 4, startDate: new Date(inDays(-45)), endDate: new Date(inDays(-40)), guests: 1, totalPrice: 100, status: 'CONFIRMED' },
    });
    const closed = await send(traveler, 'Thanks again!', old.id).expect(409);
    expect(closed.body.message).toMatch(/^This conversation is closed/);
    const { body } = await http().get(`/bookings/${old.id}/messages`).set('Authorization', traveler).expect(200);
    expect(body.canWrite).toBe(false);
  });

  describe('the "unread messages" email (n8n)', () => {
    const due = async () => (await http().get('/automation/unread-messages').set(key).expect(200)).body.items as { bookingId: number; recipientId: number }[];
    const age = (minutes: number) => prisma.message.updateMany({ where: { readAt: null }, data: { createdAt: new Date(Date.now() - minutes * 60_000) } });

    beforeEach(async () => {
      await prisma.message.deleteMany();
    });

    it('needs the automation key', async () => {
      await http().get('/automation/unread-messages').expect(401);
      await http().post(`/automation/bookings/${BOOKING}/messages-emailed`).send({ recipientId: 2 }).expect(401);
    });

    it('lists a message unread for 10 minutes, once, and again after it was read and a new one waits', async () => {
      await send(traveler, 'Is breakfast included?').expect(201);
      expect(await due()).toEqual([]); // not 10 minutes yet
      await age(11);
      const [item] = await due();
      expect(item).toMatchObject({ bookingId: BOOKING, recipient: { email: SEED.provider }, sender: { firstName: 'Sami' }, count: 1, excerpt: 'Is breakfast included?', listing: expect.any(String) });

      await http().post(`/automation/bookings/${BOOKING}/messages-emailed`).set(key).send({ recipientId: item.recipientId }).expect(200, { emailed: 1 });
      await send(traveler, 'Also, is there parking?').expect(201);
      await age(11);
      expect(await due()).toEqual([]); // already emailed: not again until read

      await http().post(`/bookings/${BOOKING}/messages/read`).set('Authorization', host).expect(200);
      await send(traveler, 'One last question').expect(201);
      await age(11);
      expect(await due()).toHaveLength(1);
    });

    it('skips someone who is on the site right now', async () => {
      const h = await connect(host);
      await send(traveler, 'Are you there?').expect(201);
      await age(11);
      expect(await due()).toEqual([]);
      h.socket.disconnect();
      await new Promise((r) => setTimeout(r, 100));
      expect(await due()).toHaveLength(1);
    });
  });
});
