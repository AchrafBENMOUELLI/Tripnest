import { Injectable } from '@nestjs/common';
import { today } from '../../common/validation.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OllamaService } from './ollama.service.js';
import { searchPrompt, searchSchema, toListingFilters, type Place } from './search-interpreter.js';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ollama: OllamaService,
  ) {}

  /** "a riad in Marrakech for 2 in May" -> { type: 'STAY', destination: 'marrakech', guests: 2, checkIn: ... } */
  async interpretSearch(query: string) {
    const [destinations, countries] = await Promise.all([
      this.prisma.destination.findMany({ select: { name: true, slug: true, region: true, country: { select: { name: true } } } }),
      this.prisma.country.findMany({ select: { name: true, slug: true } }),
    ]);
    // Read from the database, so places an admin adds are understood too.
    const places: Place[] = [
      ...destinations.map((d) => ({ name: d.name, slug: d.slug, region: d.region, country: d.country.name, kind: 'destination' as const })),
      ...countries.map((c) => ({ name: c.name, slug: c.slug, kind: 'country' as const })),
    ];
    const day = today().toISOString().slice(0, 10);
    const answer = await this.ollama.json(searchPrompt(places, day), query, searchSchema);
    return { filters: toListingFilters(answer, places, day, query) };
  }
}
