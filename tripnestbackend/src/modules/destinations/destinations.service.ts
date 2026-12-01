import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { countrySelect } from '../../common/country-select.js';
import { isPrismaError } from '../../common/prisma-errors.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateDestinationDto, DestinationQueryDto, UpdateDestinationDto } from './dto/destination.dto.js';

@Injectable()
export class DestinationsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(query: DestinationQueryDto) {
    return this.prisma.destination.findMany({
      where: query.country ? { country: { slug: query.country } } : undefined,
      orderBy: { name: 'asc' },
      include: { country: { select: countrySelect }, _count: { select: { listings: { where: { isActive: true } } } } },
    });
  }

  async findBySlug(slug: string) {
    const destination = await this.prisma.destination.findUnique({
      where: { slug },
      include: {
        country: { select: countrySelect },
        listings: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          select: { id: true, type: true, title: true, price: true, imageUrls: true, maxGuests: true },
        },
      },
    });
    if (!destination) throw new NotFoundException('Destination not found');
    return destination;
  }

  async create(dto: CreateDestinationDto) {
    try {
      return await this.prisma.destination.create({ data: dto });
    } catch (e) {
      if (isPrismaError(e, 'P2002')) throw new ConflictException('Slug already used');
      if (isPrismaError(e, 'P2003')) throw new BadRequestException('Unknown country');
      throw e;
    }
  }

  async update(id: number, dto: UpdateDestinationDto) {
    try {
      return await this.prisma.destination.update({ where: { id }, data: dto });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new NotFoundException('Destination not found');
      if (isPrismaError(e, 'P2002')) throw new ConflictException('Slug already used');
      if (isPrismaError(e, 'P2003')) throw new BadRequestException('Unknown country');
      throw e;
    }
  }

  async remove(id: number) {
    try {
      await this.prisma.destination.delete({ where: { id } });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) throw new NotFoundException('Destination not found');
      if (isPrismaError(e, 'P2003')) throw new ConflictException('Destination still has listings');
      throw e;
    }
  }
}
