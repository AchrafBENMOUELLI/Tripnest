import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolesPolicy } from '../../common/policies/roles.policy.js';
import { idSchema } from '../../common/validation.js';
import type { User } from '../auth/auth.types.js';
import { BookingsService } from './bookings.service.js';
import {
  createBookingSchema,
  setBookingTripSchema,
  type CreateBookingDto,
  type SetBookingTripDto,
} from './dto/booking.dto.js';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @Can.Anyone()
  create(@CurrentUser() user: User, @Body({ schema: createBookingSchema }) body: CreateBookingDto) {
    return this.bookingsService.create(user, body);
  }

  @Get('mine')
  @Can.Anyone()
  findMine(@CurrentUser() user: User) {
    return this.bookingsService.findMine(user);
  }

  @Get('received')
  @Can(RolesPolicy, 'provider')
  findReceived(@CurrentUser() user: User) {
    return this.bookingsService.findReceived(user);
  }

  /** What cancelling now would give back (the cancel dialog shows it before confirming). */
  @Get(':id/refund')
  @Can.Anyone() // the service only shows bookings the user is involved in
  refundPreview(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.bookingsService.refundPreview(user, id);
  }

  @Get(':id')
  @Can.Anyone() // the service only shows bookings the user is involved in
  findOne(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.bookingsService.findOne(user, id);
  }

  @Post(':id/pay')
  @HttpCode(200)
  @Can.Anyone()
  pay(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.bookingsService.pay(user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @Can.Anyone()
  cancel(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: number) {
    return this.bookingsService.cancel(user, id);
  }

  @Patch(':id/trip')
  @Can.Anyone() // the traveler's own bookings and trips only (checked in the service)
  setTrip(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: setBookingTripSchema }) body: SetBookingTripDto,
  ) {
    return this.bookingsService.setTrip(user, id, body.tripId);
  }
}
