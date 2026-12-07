import { z } from 'zod';

/** A code from the authenticator app: 6 digits (spaces allowed, apps show "123 456"). */
const appCode = z
  .string()
  .transform((v) => v.replace(/\s/g, ''))
  .pipe(z.string().regex(/^\d{6}$/));
/** A recovery code as shown ("abcde-12345"); MfaService ignores case and dashes. */
const recoveryCode = z.string().trim().min(1).max(32);

export const codeSchema = z.object({ code: appCode });
export type CodeDto = z.infer<typeof codeSchema>;

/** Proof of the second factor: the app's code, or one of the recovery codes. */
export const secondFactorSchema = z.union([
  z.strictObject({ code: appCode }),
  z.strictObject({ recoveryCode }),
]);
export type SecondFactorDto = z.infer<typeof secondFactorSchema>;

/** The sign-in's second step: the challenge from POST /auth/login, plus a code. */
export const signInCodeSchema = z.union([
  z.strictObject({ challenge: z.string().min(1).max(100), code: appCode }),
  z.strictObject({ challenge: z.string().min(1).max(100), recoveryCode }),
]);
export type SignInCodeDto = z.infer<typeof signInCodeSchema>;
