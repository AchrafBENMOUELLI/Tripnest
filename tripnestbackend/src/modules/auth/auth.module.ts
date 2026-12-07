import { Module } from '@nestjs/common';
import { MetricsModule } from '../../observability/metrics.module.js';
import { AutomationModule } from '../automation/automation.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { LoginAttempts } from './login-attempts.js';
import { AdminTwoFactorController } from './two-factor/admin-two-factor.controller.js';
import { PrismaMfaStore } from './two-factor/prisma-mfa.store.js';
import { SignInChallenges } from './two-factor/sign-in-challenges.js';
import { TwoFactorService } from './two-factor/two-factor.service.js';

@Module({
  imports: [UsersModule, MetricsModule, NotificationsModule, AutomationModule],
  controllers: [AuthController, AdminTwoFactorController],
  providers: [AuthService, EmailVerificationService, JwtAuth, LoginAttempts, PrismaMfaStore, SignInChallenges, TwoFactorService],
})
export class AuthModule {}
