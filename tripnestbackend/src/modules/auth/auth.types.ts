import type { User as DbUser } from '../../generated/prisma/client.js';

/** The user as the API sees it: never includes the password hash. */
export type User = Omit<DbUser, 'passwordHash'>;

// Tells @nestjs/authentication our user type (used by @CurrentUser(), policies, etc.)
// and that we don't use refresh tokens (local project: one access token, then sign in again).
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    refreshTokens: false;
  }
}
