import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import { DestinationsService } from './destinations.service.js';
import {
  createDestinationSchema,
  destinationQuerySchema,
  updateDestinationSchema,
  type CreateDestinationDto,
  type DestinationQueryDto,
  type UpdateDestinationDto,
} from './dto/destination.dto.js';

@Controller('destinations')
export class DestinationsController {
  constructor(private readonly destinationsService: DestinationsService) {}

  /** GET /destinations?country=tunisia */
  @Public()
  @Get()
  findAll(@Query({ schema: destinationQuerySchema }) query: DestinationQueryDto) {
    return this.destinationsService.findAll(query);
  }

  @Public()
  @Get(':slug')
  findOne(@Param('slug') slug: string) {
    return this.destinationsService.findBySlug(slug);
  }

  @Post()
  @Can(RolesPolicy, 'admin')
  create(@Body({ schema: createDestinationSchema }) body: CreateDestinationDto) {
    return this.destinationsService.create(body);
  }

  @Patch(':id')
  @Can(RolesPolicy, 'admin')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateDestinationSchema }) body: UpdateDestinationDto,
  ) {
    return this.destinationsService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(RolesPolicy, 'admin')
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.destinationsService.remove(id);
  }
}
