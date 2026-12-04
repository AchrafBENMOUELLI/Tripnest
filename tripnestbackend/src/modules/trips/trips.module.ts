import { Module } from '@nestjs/common';
import { AutomationModule } from '../automation/automation.module.js';
import { TripsController } from './trips.controller.js';
import { TripsService } from './trips.service.js';

@Module({
  imports: [AutomationModule], // emails a friend added to a trip
  controllers: [TripsController],
  providers: [TripsService],
  exports: [TripsService],
})
export class TripsModule {}
