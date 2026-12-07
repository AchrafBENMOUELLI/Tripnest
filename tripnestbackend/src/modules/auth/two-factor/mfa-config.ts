import type { MfaOptions } from '@nestjs/authentication';

/** Wrong codes (app or recovery) allowed per account before every code is refused... */
export const MFA_MAX_ATTEMPTS = 5;
/** ...for this long. */
export const MFA_LOCKOUT_MINUTES = 15;

/**
 * AuthenticationModule's `mfa` option (app.module.ts). The app's secret keys are encrypted in the
 * database with MFA_ENCRYPTION_KEY (at least 32 random characters, .env); a missing or short key
 * stops the API at startup, like a short JWT_SECRET.
 */
export function mfaOptions(): MfaOptions {
  const key = process.env.MFA_ENCRYPTION_KEY ?? '';
  if (key.length < 32) {
    throw new Error(
      'MFA_ENCRYPTION_KEY must be at least 32 characters (see .env.example). ' +
        'Generate one: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))"',
    );
  }
  return {
    encryption: { keys: [key] },
    issuer: 'TripNest', // the name authenticator apps show above the code
    maxAttempts: MFA_MAX_ATTEMPTS,
    lockoutWindow: `${MFA_LOCKOUT_MINUTES}m`,
  };
}
