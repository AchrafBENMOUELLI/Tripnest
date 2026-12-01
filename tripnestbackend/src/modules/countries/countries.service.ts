import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { isPrismaError } from '../../common/prisma-errors.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateCountryDto, UpdateCountryDto } from './dto/country.dto.js';

@Injectable()
export class CountriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.country.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { destinations: true } } },
    });
  }

  async findBySlug(slug: string) {
    const country = await this.prisma.country.findUnique({
      where: { slug },
      include: { destinations: { orderBy: { name: 'asc' } } },
    });
    if (!country) throw new NotFoundException('Country not found');
    return country;
  }

  async create(dto: CreateCountryDto) {
    try {
      return await this.prisma.country.create({ data: dto });
    } catch (e) {
      if (isPrismaError(e, 'P2002')) throw new ConflictException('Country code or slug already used');
      throw e;
    }
  }

  async update(id: number, dto: UpdateCountryDto) {
    try {
      return await this.prisma.country.update({ where: { id }, data: dto });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new NotFoundException('Country not found');
      if (isPrismaError(e, 'P2002')) throw new ConflictException('Country code or slug already used');
      throw e;
    }
  }

  /** Only an empty country can go: its destinations (and their listings) must be removed first. */
  async remove(id: number) {
    try {
      await this.prisma.country.delete({ where: { id } });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new NotFoundException('Country not found');
      if (isPrismaError(e, 'P2003')) throw new ConflictException('This country still has destinations');
      throw e;
    }
  }
}
