/**
 * npm run db:map: puts the seeded listings on the map in a database seeded before the map existed.
 * Only fills listings that have no point yet, so it never moves one a host placed.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { COORDINATES } from './coordinates.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

let filled = 0;
for (const [title, [latitude, longitude]] of Object.entries(COORDINATES)) {
  const { count } = await prisma.listing.updateMany({ where: { title, latitude: null }, data: { latitude, longitude } });
  filled += count;
}
console.log(`Map points added to ${filled} listing(s).`);
await prisma.$disconnect();
