import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { RolesPolicy } from './common/policies/roles.policy.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { mfaOptions } from './modules/auth/two-factor/mfa-config.js';
import { UsersModule } from './modules/users/users.module.js';
import { CountriesModule } from './modules/countries/countries.module.js';
import { DestinationsModule } from './modules/destinations/destinations.module.js';
import { ListingsModule } from './modules/listings/listings.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { TripsModule } from './modules/trips/trips.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { AiModule } from './modules/ai/ai.module.js';
import { CalendarModule } from './modules/calendar/calendar.module.js';
import { EarningsModule } from './modules/earnings/earnings.module.js';
import { UploadsModule } from './modules/uploads/uploads.module.js';
import { AutomationModule } from './modules/automation/automation.module.js';
import { MessagesModule } from './modules/messages/messages.module.js';
import { HealthModule } from './observability/health.module.js';
import { MetricsModule } from './observability/metrics.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    // Order matters: authentication's guard sets the user, then authorization checks it.
    // Every route requires a signed-in user unless marked @Public().
    AuthenticationModule.forRoot({
      accessToken: { key: process.env.JWT_SECRET!, ttl: '1d' },
      refreshToken: false,
      mfa: mfaOptions(), // two-step sign-in (src/modules/auth/two-factor/), stored by PrismaMfaStore
    }),
    // Every route must declare @Can(...), @Can.Anyone() or @Public(), or it answers 403.
    AuthorizationModule.forRoot(),
    AuthModule,
    MetricsModule, // GET /metrics for Prometheus
    HealthModule, // GET /health and /ready
    UsersModule,
    CountriesModule,
    DestinationsModule,
    ListingsModule,
    CalendarModule, // hosts' calendar: bookings and closed days
    BookingsModule,
    EarningsModule, // hosts' money per month and per listing, CSV export
    AutomationModule, // n8n: booking events out, /automation/* in
    AiModule, // free local AI (Ollama): search in plain words
    TripsModule,
    ReviewsModule,
    NotificationsModule,
    MessagesModule, // traveler-host conversations, live through socket.io (/live)
    UploadsModule, // photos saved on the API's disk, served at /uploads
  ],
  controllers: [AppController],
  providers: [AppService, RolesPolicy],
})
export class AppModule {}
