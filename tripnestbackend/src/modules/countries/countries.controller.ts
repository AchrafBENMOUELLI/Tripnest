import { Body, Controller, Get, Param, Patch, Post, Delete, HttpCode } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import { CountriesService } from './countries.service.js';
import {
  createCountrySchema,
  updateCountrySchema,
  type CreateCountryDto,
  type UpdateCountryDto,
} from './dto/country.dto.js';

@Controller('countries')
export class CountriesController {
  constructor(private readonly countriesService: CountriesService) {}

  @Public()
  @Get()
  findAll() {
    return this.countriesService.findAll();
  }

  @Public()
  @Get(':slug')
  findOne(@Param('slug') slug: string) {
    return this.countriesService.findBySlug(slug);
  }

  @Post()
  @Can(RolesPolicy, 'admin')
  create(@Body({ schema: createCountrySchema }) body: CreateCountryDto) {
    return this.countriesService.create(body);
  }

  @Patch(':id')
  @Can(RolesPolicy, 'admin')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateCountrySchema }) body: UpdateCountryDto,
  ) {
    return this.countriesService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(RolesPolicy, 'admin')
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.countriesService.remove(id);
  }
}
