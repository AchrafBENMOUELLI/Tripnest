import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import {
  addMemberSchema,
  createTripSchema,
  updateTripSchema,
  type AddMemberDto,
  type CreateTripDto,
  type UpdateTripDto,
} from './dto/trip.dto.js';
import { TripsService } from './trips.service.js';

@Controller('trips')
@Can.Anyone() // any signed-in user, on trips they own or were added to (scoped in the service)
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  findAll(@CurrentUser() user: User) {
    return this.tripsService.findAll(user);
  }

  @Get(':id')
  findOne(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.tripsService.findOne(user, id);
  }

  @Post()
  create(@CurrentUser() user: User, @Body({ schema: createTripSchema }) body: CreateTripDto) {
    return this.tripsService.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateTripSchema }) body: UpdateTripDto,
  ) {
    return this.tripsService.update(user, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.tripsService.remove(user, id);
  }

  /** Share the trip with a friend (owner only). */
  @Post(':id/members')
  addMember(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: addMemberSchema }) body: AddMemberDto,
  ) {
    return this.tripsService.addMember(user, id, body);
  }

  /** The owner removes someone, or a member leaves (their own id). */
  @Delete(':id/members/:userId')
  @HttpCode(204)
  removeMember(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Param('userId', { schema: idSchema }) userId: number,
  ) {
    return this.tripsService.removeMember(user, id, userId);
  }
}
