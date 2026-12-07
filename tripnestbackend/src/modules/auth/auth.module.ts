import { Module } from '@nestjs/common';
import { MetricsModule } from '../../observability/metrics.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { LoginAttempts } from './login-attempts.js';

@Module({
  imports: [UsersModule, MetricsModule],
  controllers: [AuthController],
  providers: [AuthService, JwtAuth, LoginAttempts],
})
export class AuthModule {}
