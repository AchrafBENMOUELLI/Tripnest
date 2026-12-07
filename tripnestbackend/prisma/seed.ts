// Seed data for local development. Run with: npm run db:seed
// It wipes the tables first, so it can be re-run any time.
import 'dotenv/config';
import { destinationPhotos, listingPhotos } from './seed-photos.js';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { coordinatesOf } from './coordinates.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const PASSWORD = 'password123'; // same for every seed user

const destinations = [
  { name: 'Tunis', slug: 'tunis', region: 'Tunis', description: 'The capital: the UNESCO-listed medina, souks, and the Bardo Museum.' },
  { name: 'Sidi Bou Said', slug: 'sidi-bou-said', region: 'Tunis', description: 'Blue and white cliff-top village overlooking the Gulf of Tunis.' },
  { name: 'Djerba', slug: 'djerba', region: 'Médenine', description: 'Island of beaches, palm groves, Houmt Souk and the El Ghriba synagogue.' },
  { name: 'Tozeur', slug: 'tozeur', region: 'Tozeur', description: 'Desert oasis town, gateway to Chott el Djerid and the mountain oases.' },
  { name: 'Hammamet', slug: 'hammamet', region: 'Nabeul', description: 'Seaside resort with a walled medina and long sandy beaches.' },
  { name: 'Sousse', slug: 'sousse', region: 'Sousse', description: 'Coastal city with a historic medina, ribat, and lively nightlife.' },
];

async function main() {
  // Empty every table and restart ids at 1, so seed data always has the same ids.
  await prisma.$executeRawUnsafe(
    'TRUNCATE "MfaAuthenticator", "MfaRecoveryCode", "MfaFailure", "EmailVerification", "PasswordReset", "Message", "Review", "Favorite", "Booking", "Trip", "Listing", "Destination", "Country", "User" RESTART IDENTITY CASCADE',
  );

  // Same hasher the API uses for sign-in
  const passwordHash = await new PasswordHasher().hash(PASSWORD);

  const admin = await prisma.user.create({
    data: { email: 'admin@tripnest.tn', passwordHash, emailVerifiedAt: new Date(), firstName: 'Amira', lastName: 'Admin', role: 'ADMIN' },
  });
  const provider = await prisma.user.create({
    data: { email: 'provider@tripnest.tn', passwordHash, emailVerifiedAt: new Date(), firstName: 'Karim', lastName: 'Provider', role: 'PROVIDER', phone: '+216 20 000 000' },
  });
  const traveler = await prisma.user.create({
    data: { email: 'traveler@tripnest.tn', passwordHash, emailVerifiedAt: new Date(), firstName: 'Sami', lastName: 'Traveler', role: 'TRAVELER' },
  });

  // More countries can be added here (or by an admin through POST /countries).
  const tunisia = await prisma.country.create({
    data: { code: 'TN', name: 'Tunisia', slug: 'tunisia', currency: 'TND' },
  });

  const dest: Record<string, number> = {};
  for (const d of destinations) {
    const created = await prisma.destination.create({
      data: { ...d, imageUrl: destinationPhotos[d.slug], countryId: tunisia.id },
    });
    dest[d.slug] = created.id;
  }

  // A second country, to show prices in another currency. No listings yet: "coming soon".
  const morocco = await prisma.country.create({
    data: { code: 'MA', name: 'Morocco', slug: 'morocco', currency: 'MAD' },
  });
  await prisma.destination.create({
    data: {
      name: 'Marrakech',
      slug: 'marrakech',
      region: 'Marrakech-Safi',
      description: 'Red city of souks, gardens and riads at the foot of the Atlas.',
      imageUrl: destinationPhotos['marrakech'],
      countryId: morocco.id,
    },
  });

  const listingData = [
    { type: 'STAY', title: 'Dar Fatma guesthouse', destination: 'sidi-bou-said', price: 220, maxGuests: 2, description: 'Traditional house with a terrace facing the sea.' },
    { type: 'STAY', title: 'Medina riad', destination: 'tunis', price: 160, maxGuests: 3, description: 'Restored riad a few minutes from Zitouna Mosque.' },
    { type: 'STAY', title: 'Beach bungalow', destination: 'djerba', price: 190, maxGuests: 4, description: 'Bungalow steps from Sidi Mahrez beach.' },
    { type: 'STAY', title: 'Oasis eco-lodge', destination: 'tozeur', price: 140, maxGuests: 2, description: 'Mud-brick lodge in the palm grove.' },
    { type: 'STAY', title: 'Seaside apartment', destination: 'hammamet', price: 130, maxGuests: 5, description: 'Two-bedroom apartment near Yasmine Hammamet.' },
    { type: 'EXPERIENCE', title: 'Medina food walk', destination: 'tunis', price: 75, maxGuests: 10, durationHours: 3, description: 'Taste brik, lablabi and makroudh with a local guide.' },
    { type: 'EXPERIENCE', title: 'Sahara sunset 4x4 tour', destination: 'tozeur', price: 120, maxGuests: 6, durationHours: 5, description: 'Chott el Djerid, Ong Jemel and sunset over the dunes.' },
    { type: 'EXPERIENCE', title: 'Pottery workshop in Guellala', destination: 'djerba', price: 55, maxGuests: 8, durationHours: 2, description: 'Shape your own piece with a Guellala potter.' },
    { type: 'EXPERIENCE', title: 'Ribat and medina tour', destination: 'sousse', price: 45, maxGuests: 12, durationHours: 2, description: 'Guided visit of the ribat, the Great Mosque and the souks.' },
  ] as const;

  const listings = [];
  for (const { destination, ...l } of listingData) {
    listings.push(
      await prisma.listing.create({
        data: { ...l, ...coordinatesOf(l.title), imageUrls: listingPhotos[l.title] ?? [], providerId: provider.id, destinationId: dest[destination] },
      }),
    );
  }

  // Cancellation policies (the rest stay flexible): strict for Dar Fatma (listing 1), moderate for the Medina riad (2).
  await prisma.listing.update({ where: { id: listings[0].id }, data: { cancellationPolicy: 'STRICT' } });
  await prisma.listing.update({ where: { id: listings[1].id }, data: { cancellationPolicy: 'MODERATE' } });

  // Seasonal and weekend prices on the Medina riad (listing 2, which the feature tests don't book):
  // TND 200 on Friday and Saturday nights, TND 240 a night all summer.
  await prisma.listing.update({ where: { id: listings[1].id }, data: { weekendPrice: 200 } });
  await prisma.seasonalPrice.create({
    data: { listingId: listings[1].id, name: 'Summer', startDate: new Date('2027-07-01'), endDate: new Date('2027-08-31'), price: 240 },
  });

  // A sample trip for the traveler, with one paid booking and one pending
  const trip = await prisma.trip.create({
    data: {
      title: 'Spring week in the south',
      startDate: new Date('2027-04-10'),
      endDate: new Date('2027-04-16'),
      userId: traveler.id,
      destinations: { connect: [{ id: dest['djerba'] }, { id: dest['tozeur'] }] },
    },
  });

  await prisma.booking.create({
    data: {
      userId: traveler.id, listingId: listings[2].id, tripId: trip.id,
      startDate: new Date('2027-04-10'), endDate: new Date('2027-04-13'), guests: 2,
      totalPrice: 570, status: 'CONFIRMED', paymentStatus: 'PAID', paidAt: new Date(),
    },
  });
  await prisma.booking.create({
    data: {
      userId: traveler.id, listingId: listings[6].id, tripId: trip.id,
      startDate: new Date('2027-04-14'), guests: 2, totalPrice: 240,
    },
  });

  await prisma.review.create({
    data: { userId: traveler.id, listingId: listings[0].id, rating: 5, comment: 'Amazing view and very kind hosts.', checkedAt: new Date() },
  });
  await prisma.favorite.create({ data: { userId: traveler.id, listingId: listings[1].id } });

  console.log(`Seeded: 3 users (${admin.email}, ${provider.email}, ${traveler.email} / ${PASSWORD}), 2 countries, ${destinations.length + 1} destinations, ${listings.length} listings, 1 trip, 2 bookings.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
