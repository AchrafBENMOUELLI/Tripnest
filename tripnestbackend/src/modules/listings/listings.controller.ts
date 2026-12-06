import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import {
  createListingSchema,
  createSeasonSchema,
  listingQuerySchema,
  quoteQuerySchema,
  updateListingSchema,
  type CreateListingDto,
  type CreateSeasonDto,
  type ListingQueryDto,
  type QuoteQueryDto,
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

  /** e.g. GET /listings/3/quote?checkIn=2027-07-01&checkOut=2027-07-05: a stay's price, night by night. */
  @Public()
  @Get(':id/quote')
  quote(@Param('id', { schema: idSchema }) id: number, @Query({ schema: quoteQuerySchema }) query: QuoteQueryDto) {
    return this.listingsService.quote(id, query);
  }

  /** Seasonal prices: the listing's host only (checked in the service). */
  @Get(':id/seasons')
  @Can(RolesPolicy, 'provider')
  seasons(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.listingsService.seasons(user, id);
  }

  @Post(':id/seasons')
  @Can(RolesPolicy, 'provider')
  addSeason(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: createSeasonSchema }) body: CreateSeasonDto,
  ) {
    return this.listingsService.addSeason(user, id, body);
  }

  @Delete(':id/seasons/:seasonId')
  @HttpCode(204)
  @Can(RolesPolicy, 'provider')
  removeSeason(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Param('seasonId', { schema: idSchema }) seasonId: number,
  ) {
    return this.listingsService.removeSeason(user, id, seasonId);
  }
}
