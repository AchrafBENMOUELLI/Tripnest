// Extra demo data, so the site looks lived-in: more hosts, travelers, listings, reviews and bookings.
// Run with: npm run db:seed:demo   (after npm run db:seed)
//
// Unlike seed.ts it only ADDS rows: nothing is deleted, so accounts and places created through the
// site are kept. If the demo data is already there it does nothing. The feature tests don't use it.
import 'dotenv/config';
import { destinationPhotos, listingPhotos } from './seed-photos.js';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const PASSWORD = 'password123'; // same as seed.ts
const MARKER_EMAIL = 'leila@tripnest.tn'; // present = demo data already added

// Photos already used by seed.ts (credited on /credits), reused so no new credits are needed.
const photo = (title: string, i = 0) => listingPhotos[title][i];
const PHOTOS: Record<string, string[]> = {
  'sidi-bou-said': [photo('Dar Fatma guesthouse', 0), destinationPhotos['sidi-bou-said']],
  tunis: [photo('Medina riad', 0), destinationPhotos['tunis'], photo('Medina food walk', 0)],
  djerba: [photo('Beach bungalow', 0), destinationPhotos['djerba'], photo('Pottery workshop in Guellala', 0)],
  tozeur: [photo('Oasis eco-lodge', 0), destinationPhotos['tozeur'], photo('Sahara sunset 4x4 tour', 0), photo('Sahara sunset 4x4 tour', 1)],
  hammamet: [photo('Seaside apartment', 0), destinationPhotos['hammamet']],
  sousse: [photo('Ribat and medina tour', 0), destinationPhotos['sousse']],
  marrakech: [destinationPhotos['marrakech'], photo('Medina riad', 0)],
};
// Each listing starts on a different photo of its destination, so neighbours don't look identical.
const photosFor = (slug: string, offset: number) => {
  const pool = PHOTOS[slug];
  return pool.map((_, i) => pool[(i + offset) % pool.length]);
};

const hosts = [
  { key: 'leila', email: MARKER_EMAIL, firstName: 'Leila', lastName: 'Haddad', phone: '+216 22 418 903' },
  { key: 'youssef', email: 'youssef@tripnest.ma', firstName: 'Youssef', lastName: 'El Amrani', phone: '+212 6 61 24 57 80' },
] as const;

const travelers = [
  { key: 'ines', firstName: 'Inès', lastName: 'Ben Salah' },
  { key: 'mehdi', firstName: 'Mehdi', lastName: 'Trabelsi' },
  { key: 'sarah', firstName: 'Sarah', lastName: 'Martin' },
  { key: 'lucas', firstName: 'Lucas', lastName: 'Moreau' },
  { key: 'nour', firstName: 'Nour', lastName: 'Jebali' },
  { key: 'omar', firstName: 'Omar', lastName: 'Bennani' },
  { key: 'emma', firstName: 'Emma', lastName: 'Schmidt' },
  { key: 'yasmine', firstName: 'Yasmine', lastName: 'Gharbi' },
] as const;

type HostKey = (typeof hosts)[number]['key'] | 'karim';
type ListingSeed = {
  host: HostKey;
  type: 'STAY' | 'EXPERIENCE';
  title: string;
  destination: keyof typeof PHOTOS;
  price: number; // in the destination country's currency
  maxGuests: number;
  durationHours?: number;
  address?: string;
  description: string;
  isActive?: boolean;
};

const listingData: ListingSeed[] = [
  // Tunisia
  { host: 'leila', type: 'STAY', title: 'Houch with a private patio', destination: 'djerba', price: 210, maxGuests: 6, address: 'Erriadh, Djerba', description: 'A traditional Djerbian houch around a whitewashed patio, with a plunge pool and bikes to reach the beach.' },
  { host: 'leila', type: 'STAY', title: 'Olive grove studio', destination: 'djerba', price: 95, maxGuests: 2, address: 'Midoun, Djerba', description: 'Quiet studio among old olive trees, ten minutes by bike from the Midoun market.' },
  { host: 'leila', type: 'EXPERIENCE', title: 'Djerba street-art walk in Erriadh', destination: 'djerba', price: 40, maxGuests: 10, durationHours: 2, description: 'Walk the Djerbahood murals with a local artist and stop by El Ghriba synagogue.' },
  { host: 'leila', type: 'EXPERIENCE', title: 'Flamingo boat trip to Ras Rmel', destination: 'djerba', price: 65, maxGuests: 12, durationHours: 4, description: 'Pirate-style boat to Flamingo Island, grilled fish lunch on board and time to swim.' },
  { host: 'leila', type: 'STAY', title: 'Desert camp under the stars', destination: 'tozeur', price: 175, maxGuests: 4, address: 'Near Ong Jemel', description: 'Berber tent with real beds, dinner by the fire and the dunes at sunrise.' },
  { host: 'leila', type: 'EXPERIENCE', title: 'Mountain oases day trip', destination: 'tozeur', price: 110, maxGuests: 6, durationHours: 7, description: 'Chebika, Tamerza and Mides canyon by 4x4, with a swim under the Tamerza waterfall.' },
  { host: 'karim', type: 'STAY', title: 'Blue door suite', destination: 'sidi-bou-said', price: 260, maxGuests: 2, address: 'Rue Habib Thameur, Sidi Bou Said', description: 'Suite with its own rooftop, breakfast on the terrace and the gulf at your feet.' },
  { host: 'karim', type: 'EXPERIENCE', title: 'Sidi Bou Said sunset and mint tea', destination: 'sidi-bou-said', price: 35, maxGuests: 8, durationHours: 2, description: 'Stroll the lanes with a guide, then pine-nut tea at Café des Délices as the sun goes down.' },
  { host: 'karim', type: 'STAY', title: 'Rooftop flat by Bab Souika', destination: 'tunis', price: 120, maxGuests: 4, address: 'Bab Souika, Tunis', description: 'Bright flat with a rooftop over the medina, close to the souks and the tram.' },
  { host: 'karim', type: 'EXPERIENCE', title: 'Carthage and the Bardo in a day', destination: 'tunis', price: 90, maxGuests: 10, durationHours: 6, description: 'The Punic ports, the Antonine baths and the Bardo mosaics with an archaeologist guide.' },
  { host: 'karim', type: 'STAY', title: 'Garden villa in Hammamet', destination: 'hammamet', price: 340, maxGuests: 8, address: 'Hammamet Nord', description: 'Four-bedroom villa with a pool, jasmine garden and a five-minute walk to the beach.' },
  { host: 'karim', type: 'EXPERIENCE', title: 'Hammam and spa afternoon', destination: 'hammamet', price: 70, maxGuests: 4, durationHours: 3, description: 'Steam, black-soap scrub and a massage in a traditional hammam.' },
  { host: 'karim', type: 'STAY', title: 'Marina view apartment', destination: 'sousse', price: 110, maxGuests: 4, address: 'Port El Kantaoui', description: 'Two-room apartment over the marina, with a pool shared by the residence.' },
  { host: 'karim', type: 'STAY', title: 'Medina loft (renovation)', destination: 'sousse', price: 85, maxGuests: 2, description: 'Paused while the kitchen is being redone.', isActive: false },
  // Morocco (prices in MAD)
  { host: 'youssef', type: 'STAY', title: 'Riad Dar Zitoun', destination: 'marrakech', price: 1100, maxGuests: 4, address: 'Derb Zitoun, Medina', description: 'Six-room riad with an orange-tree courtyard and a rooftop facing the Atlas.' },
  { host: 'youssef', type: 'STAY', title: 'Palmeraie pool house', destination: 'marrakech', price: 1650, maxGuests: 6, address: 'Palmeraie', description: 'Contemporary house with a heated pool among the palm trees, twenty minutes from the medina.' },
  { host: 'youssef', type: 'EXPERIENCE', title: 'Jemaa el-Fna night food tour', destination: 'marrakech', price: 450, maxGuests: 8, durationHours: 3, description: 'Snail soup, tanjia and mint tea through the night stalls with a local foodie.' },
  { host: 'youssef', type: 'EXPERIENCE', title: 'Atlas mountains and Berber villages', destination: 'marrakech', price: 650, maxGuests: 7, durationHours: 9, description: 'Ourika valley, a walk to the waterfalls and lunch in a Berber family home.' },
];

// Comments by rating; reviews pick from them in turn.
const COMMENTS: Record<number, string[]> = {
  5: [
    'Everything was perfect, we already want to come back.',
    'Spotless, beautifully decorated and the host thought of everything.',
    'The highlight of our trip. Our guide was passionate and funny.',
    'Better than the photos. Breakfast on the terrace was unforgettable.',
    'Warm welcome, great advice for restaurants, and a quiet night.',
  ],
  4: [
    'Lovely place, just a bit hard to find the first time.',
    'Very good value. The wifi was slow but who cares with that view.',
    'Great experience overall, a little rushed at the end.',
    'Comfortable and clean, the street can be noisy in the evening.',
  ],
  3: ['Nice spot, but the room was smaller than expected.', 'Interesting tour, though the group was too big.'],
};

// [traveler, listing title, rating]: each becomes a past, paid booking plus a review.
const reviews: [string, string, number][] = [
  ['ines', 'Houch with a private patio', 5], ['sarah', 'Houch with a private patio', 5], ['lucas', 'Houch with a private patio', 4],
  ['mehdi', 'Olive grove studio', 4], ['emma', 'Olive grove studio', 5],
  ['nour', 'Djerba street-art walk in Erriadh', 5], ['omar', 'Djerba street-art walk in Erriadh', 4],
  ['sarah', 'Flamingo boat trip to Ras Rmel', 4], ['yasmine', 'Flamingo boat trip to Ras Rmel', 3],
  ['lucas', 'Desert camp under the stars', 5], ['emma', 'Desert camp under the stars', 5], ['mehdi', 'Desert camp under the stars', 5],
  ['ines', 'Mountain oases day trip', 5], ['omar', 'Mountain oases day trip', 4],
  ['yasmine', 'Blue door suite', 5], ['sarah', 'Blue door suite', 4],
  ['nour', 'Sidi Bou Said sunset and mint tea', 5], ['lucas', 'Sidi Bou Said sunset and mint tea', 5],
  ['emma', 'Rooftop flat by Bab Souika', 4], ['mehdi', 'Carthage and the Bardo in a day', 5], ['ines', 'Carthage and the Bardo in a day', 4],
  ['omar', 'Garden villa in Hammamet', 5], ['yasmine', 'Hammam and spa afternoon', 4], ['nour', 'Marina view apartment', 3],
  ['sarah', 'Riad Dar Zitoun', 5], ['emma', 'Riad Dar Zitoun', 5], ['lucas', 'Palmeraie pool house', 4],
  ['mehdi', 'Jemaa el-Fna night food tour', 5], ['nour', 'Jemaa el-Fna night food tour', 5], ['ines', 'Atlas mountains and Berber villages', 4],
  // Some of seed.ts's listings get reviews too
  ['omar', 'Medina riad', 4], ['emma', 'Beach bungalow', 5], ['lucas', 'Medina food walk', 5], ['yasmine', 'Sahara sunset 4x4 tour', 5],
  ['sarah', 'Pottery workshop in Guellala', 4], ['mehdi', 'Ribat and medina tour', 4], ['nour', 'Seaside apartment', 4],
];

// [traveler, listing title, start (YYYY-MM-DD), nights or guests, state, made how many hours ago]: upcoming bookings
// for the hosts' dashboards and the admin pages.
type State = 'confirmed' | 'pending' | 'cancelled' | 'refunded';
// Pending ones have different ages for the n8n "unpaid bookings" workflow: 80 h (expires), 30 h (reminder), 2 h (nothing yet).
const upcoming: [string, string, string, number, State, number?][] = [
  ['ines', 'Riad Dar Zitoun', '2027-01-14', 4, 'confirmed'],
  ['mehdi', 'Houch with a private patio', '2027-02-05', 5, 'confirmed'],
  ['sarah', 'Desert camp under the stars', '2027-02-20', 2, 'pending', 80],
  ['lucas', 'Garden villa in Hammamet', '2027-07-10', 7, 'confirmed'],
  ['emma', 'Jemaa el-Fna night food tour', '2027-01-16', 2, 'confirmed'],
  ['omar', 'Blue door suite', '2027-03-03', 3, 'cancelled'],
  ['nour', 'Flamingo boat trip to Ras Rmel', '2027-05-22', 4, 'pending', 30],
  ['yasmine', 'Palmeraie pool house', '2027-04-01', 6, 'refunded'],
  ['sarah', 'Carthage and the Bardo in a day', '2027-03-12', 2, 'confirmed'],
  ['lucas', 'Atlas mountains and Berber villages', '2027-01-18', 3, 'pending', 2],
];

const DAY_MS = 24 * 60 * 60 * 1000;
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);

async function main() {
  if (await prisma.user.findUnique({ where: { email: MARKER_EMAIL } })) {
    console.log('Demo data is already there: nothing added.');
    return;
  }

  // What seed.ts created, found by unique fields so ids don't matter.
  const karim = await prisma.user.findUnique({ where: { email: 'provider@tripnest.tn' } });
  const sami = await prisma.user.findUnique({ where: { email: 'traveler@tripnest.tn' } });
  const destinations = await prisma.destination.findMany({ where: { slug: { in: Object.keys(PHOTOS) } } });
  if (!karim || !sami || destinations.length !== Object.keys(PHOTOS).length) {
    throw new Error('Run the base seed first (npm run db:seed): the demo data builds on its users and destinations.');
  }
  const destId = Object.fromEntries(destinations.map((d) => [d.slug, d.id]));

  const passwordHash = await new PasswordHasher().hash(PASSWORD);
  const users: Record<string, number> = { karim: karim.id, sami: sami.id };
  for (const h of hosts) {
    const { key, ...data } = h;
    users[key] = (await prisma.user.create({ data: { ...data, passwordHash, role: 'PROVIDER' } })).id;
  }
  for (const t of travelers) {
    const { key, ...data } = t;
    const email = `${key}@example.com`;
    users[key] = (await prisma.user.create({ data: { ...data, email, passwordHash, role: 'TRAVELER' } })).id;
  }

  // New listings, then every listing (seed.ts's too) by title.
  for (const [i, { host, destination, ...l }] of listingData.entries()) {
    await prisma.listing.create({
      data: { ...l, imageUrls: photosFor(destination, i), providerId: users[host], destinationId: destId[destination] },
    });
  }
  const allListings = await prisma.listing.findMany();
  const byTitle = new Map(allListings.map((l) => [l.title, l]));
  const listing = (title: string) => {
    const found = byTitle.get(title);
    if (!found) throw new Error(`Listing not found: ${title}`);
    return found;
  };

  // A booking with its price worked out like the API does: per night for stays, per person for experiences.
  // `amount` is the number of nights (stays) or guests (experiences).
  // Past bookings were made a month before the stay; upcoming ones `hoursAgo` (10 days by default), never in the future.
  const book = (userId: number, title: string, start: Date, amount: number, state: State | 'past', hoursAgo = 240) => {
    const createdAt = state === 'past' ? addDays(start, -30) : new Date(Date.now() - hoursAgo * 3_600_000);
    const l = listing(title);
    const isStay = l.type === 'STAY';
    const guests = isStay ? Math.min(2, l.maxGuests) : amount;
    const paid = state === 'past' || state === 'confirmed' || state === 'refunded';
    return prisma.booking.create({
      data: {
        userId,
        listingId: l.id,
        startDate: start,
        endDate: isStay ? addDays(start, amount) : null,
        guests,
        totalPrice: l.price.mul(amount),
        status: state === 'pending' ? 'PENDING' : state === 'cancelled' || state === 'refunded' ? 'CANCELLED' : 'CONFIRMED',
        paymentStatus: state === 'refunded' ? 'REFUNDED' : paid ? 'PAID' : 'UNPAID',
        paidAt: paid ? new Date(createdAt.getTime() + 3_600_000) : null,
        createdAt,
      },
    });
  };

  // Past stays never overlap: each listing's guests come one after the other, 10 days apart.
  const nextFree = new Map<string, Date>();
  const commentTurn: Record<number, number> = { 3: 0, 4: 0, 5: 0 };
  for (const [traveler, title, rating] of reviews) {
    const start = nextFree.get(title) ?? day('2026-03-02');
    nextFree.set(title, addDays(start, 10));
    const isStay = listing(title).type === 'STAY';
    await book(users[traveler], title, start, isStay ? 3 : 2, 'past');
    const pool = COMMENTS[rating];
    await prisma.review.create({
      data: {
        userId: users[traveler],
        listingId: listing(title).id,
        rating,
        comment: pool[commentTurn[rating]++ % pool.length],
        createdAt: addDays(start, isStay ? 5 : 2),
      },
    });
  }
  for (const [traveler, title, start, amount, state, hoursAgo] of upcoming) {
    await book(users[traveler], title, day(start), amount, state, hoursAgo);
  }

  // Sami (the sample traveler) gets more favorites and a second trip.
  for (const title of ['Houch with a private patio', 'Desert camp under the stars', 'Riad Dar Zitoun', 'Blue door suite', 'Jemaa el-Fna night food tour']) {
    await prisma.favorite.create({ data: { userId: sami.id, listingId: listing(title).id } });
  }
  const trip = await prisma.trip.create({
    data: {
      title: 'Long weekend in Marrakech',
      startDate: day('2027-05-20'),
      endDate: day('2027-05-24'),
      notes: 'Book the cooking class if there is time. Bring a scarf for the Atlas.',
      userId: sami.id,
      destinations: { connect: [{ id: destId['marrakech'] }] },
    },
  });
  const riad = await book(sami.id, 'Riad Dar Zitoun', day('2027-05-20'), 4, 'confirmed');
  await prisma.booking.update({ where: { id: riad.id }, data: { tripId: trip.id } });

  const bookings = reviews.length + upcoming.length + 1;
  console.log(
    `Demo data added: ${hosts.length} hosts, ${travelers.length} travelers (password ${PASSWORD}), ` +
      `${listingData.length} listings, ${reviews.length} reviews, ${bookings} bookings, 1 trip.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
