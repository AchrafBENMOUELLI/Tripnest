"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { actionMessages } from "@/i18n/action-messages";
import { api, ApiError } from "@/lib/api";
import { translateApiError } from "@/lib/api-errors";
import { flash } from "@/lib/flash";
import { clearSession, safeNext, setSession } from "@/lib/session";
import type { User } from "@/types";

export type AuthFormState = {
  error?: string;
  /** Typed values, so the form keeps them after an error (never the password). */
  values?: Record<string, string>;
  /** Two-step sign-in: the password was right, the form now asks for a code (sent back with this). */
  challenge?: string;
  /** The code step shows the recovery code field instead of the app's code. */
  recovery?: boolean;
} | undefined;

type Session = { accessToken: string; expiresIn: number; user: User };
/** POST /auth/login: a session, or for accounts with two-step sign-in, a challenge for the code step. */
type SignInAnswer = Session | { twoFactorRequired: true; challenge: string };
type ActionMessages = Awaited<ReturnType<typeof actionMessages>>;

const field = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

/** Where to go after signing in: the page that asked for it, else the user's home. */
function homeFor(user: User, next: string) {
  if (next !== "/") return next;
  return user.role === "PROVIDER" ? "/provider/dashboard" : user.role === "ADMIN" ? "/admin/users" : "/";
}

/** Both steps of signing in: email and password, then (two-step sign-in) the code. */
export async function login(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const email = field(data, "email");
  const values = { email };
  if (data.get("intent") === "restart") return { values }; // "Sign in with another account"
  const m = await actionMessages();
  const challenge = String(data.get("challenge") ?? "");
  if (challenge) return loginCode(challenge, data, m);

  const password = String(data.get("password") ?? "");
  const t = m.auth.errors;
  if (!email || !password) return { error: t.loginMissing, values };

  let answer: SignInAnswer;
  try {
    answer = await api<SignInAnswer>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
      // The API limits failed sign-ins per visitor address: pass on the one this server received.
      headers: await forwardedFor(),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 429) {
      return { error: translateApiError(e.message, m.apiErrors) ?? t.loginFailed, values };
    }
    if (e instanceof ApiError && (e.status === 401 || e.status === 400)) {
      return { error: t.loginWrong, values };
    }
    return { error: t.loginFailed, values };
  }

  if ("twoFactorRequired" in answer) return { challenge: answer.challenge, values };
  return signedIn(answer, data);
}

/** The code step: the challenge from the password step, plus the app's code or a recovery code. */
async function loginCode(challenge: string, data: FormData, m: ActionMessages): Promise<AuthFormState> {
  const recovery = data.get("method") === "recovery";
  const code = field(data, "code");
  const keep = { challenge, recovery, values: { email: field(data, "email") } };
  if (!code) return { ...keep, error: m.auth.errors.codeMissing };

  let session: Session;
  try {
    session = await api<Session>("/auth/login/code", {
      method: "POST",
      body: JSON.stringify(recovery ? { challenge, recoveryCode: code } : { challenge, code: code.replace(/\s/g, "") }),
    });
  } catch (e) {
    if (e instanceof ApiError) {
      const message = translateApiError(e.message, m.apiErrors) ?? m.auth.errors.loginFailed;
      // Expired (10 minutes, or the API restarted): back to the password step.
      if (e.message.startsWith("This sign-in has expired")) return { error: message, values: keep.values };
      if (e.status === 401 || e.status === 429) return { ...keep, error: message };
      if (e.status === 400) return { ...keep, error: m.apiErrors.codeWrong }; // not 6 digits
    }
    return { ...keep, error: m.auth.errors.loginFailed };
  }
  return signedIn(session, data);
}

async function signedIn(session: Session, data: FormData): Promise<never> {
  await setSession(session.accessToken, session.user.role, session.expiresIn);
  await flash("signedIn");
  redirect(homeFor(session.user, safeNext(data.get("next"))));
}

/**
 * The visitor's address chain, as Next.js received it. Next.js fills it with the visitor's address
 * only when the request has none: a visitor can send their own, so the API's per-address limit
 * is a soft one through the website (the per-email limit isn't).
 */
async function forwardedFor(): Promise<Record<string, string>> {
  const chain = (await headers()).get("x-forwarded-for");
  return chain ? { "X-Forwarded-For": chain } : {};
}

export async function register(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const values = {
    firstName: field(data, "firstName"),
    lastName: field(data, "lastName"),
    email: field(data, "email"),
    role: field(data, "role") === "PROVIDER" ? "PROVIDER" : "TRAVELER",
  };
  const password = String(data.get("password") ?? "");
  const m = await actionMessages();
  const t = m.auth.errors;
  if (!values.firstName || !values.lastName || !values.email) return { error: t.registerMissing, values };
  if (password.length < 8) return { error: t.passwordShort, values };

  let session: Session;
  try {
    session = await api<Session>("/auth/register", { method: "POST", body: JSON.stringify({ ...values, password, lang: m.lang }) }); // lang: the confirmation email's language
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      return { error: t.emailTaken, values };
    }
    if (e instanceof ApiError && e.status === 400) {
      return { error: t.registerInvalid, values };
    }
    return { error: t.registerFailed, values };
  }

  await setSession(session.accessToken, session.user.role, session.expiresIn);
  await flash("accountCreated");
  redirect(homeFor(session.user, safeNext(data.get("next"))));
}

export async function logout() {
  await clearSession();
  redirect("/");
}

export type ResetRequestState = { sent?: boolean; error?: string; email?: string } | undefined;

/** Asks the API for a reset link. The API answers the same for unknown emails, and so do we. */
export async function requestPasswordReset(_prev: ResetRequestState, data: FormData): Promise<ResetRequestState> {
  const email = field(data, "email");
  const t = (await actionMessages()).auth.errors;
  if (!email) return { error: t.forgotMissing, email };
  try {
    await api("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) return { error: t.emailInvalid, email };
    return { error: t.forgotFailed, email };
  }
  return { sent: true, email };
}

export type ResetState = { error?: string; expired?: boolean } | undefined;

export async function resetPassword(_prev: ResetState, data: FormData): Promise<ResetState> {
  const token = String(data.get("token") ?? "");
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirm") ?? "");
  const t = (await actionMessages()).auth.errors;
  if (password.length < 8) return { error: t.newPasswordShort };
  if (password !== confirm) return { error: t.mismatch };
  try {
    await api("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      return { error: t.linkExpired, expired: true };
    }
    return { error: t.resetFailed };
  }
  await flash("passwordChanged");
  redirect("/login");
}
