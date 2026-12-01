import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import {
  createListingSchema,
  listingQuerySchema,
  updateListingSchema,
  type CreateListingDto,
  type ListingQueryDto,
  type UpdateListingDto,
} from './dto/listing.dto.js';
import { ListingsService } from './listings.service.js';

@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  /** e.g. GET /listings?type=STAY&destination=djerba&minPrice=100&guests=2&page=1 */
  @Public()
  @Get()
  search(@Query({ schema: listingQuerySchema }) query: ListingQueryDto) {
    return this.listingsService.search(query);
  }

  // Static paths before ':id', or Express would read "mine" as an id.
  @Get('mine')
  @Can(RolesPolicy, 'provider')
  findMine(@CurrentUser() user: User) {
    return this.listingsService.findByProvider(user.id);
  }

  @Get('all')
  @Can(RolesPolicy, 'admin')
  findAll() {
    return this.listingsService.findAll();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.listingsService.findPublic(id);
  }

  @Post()
  @Can(RolesPolicy, 'provider')
  create(@CurrentUser() user: User, @Body({ schema: createListingSchema }) body: CreateListingDto) {
    return this.listingsService.create(user, body);
  }

  @Patch(':id')
  @Can(RolesPolicy, 'provider')
  update(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateListingSchema }) body: UpdateListingDto,
  ) {
    return this.listingsService.update(user, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(RolesPolicy, 'provider')
  remove(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.listingsService.remove(user, id);
  }
}
