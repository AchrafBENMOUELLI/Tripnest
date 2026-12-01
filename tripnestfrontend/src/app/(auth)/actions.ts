"use server";

import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { clearSession, safeNext, setSession } from "@/lib/session";
import type { User } from "@/types";

export type AuthFormState = {
  error?: string;
  /** Typed values, so the form keeps them after an error (never the password). */
  values?: Record<string, string>;
} | undefined;

type Session = { accessToken: string; expiresIn: number; user: User };

const field = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

/** Where to go after signing in: the page that asked for it, else the user's home. */
function homeFor(user: User, next: string) {
  if (next !== "/") return next;
  return user.role === "PROVIDER" ? "/provider/dashboard" : user.role === "ADMIN" ? "/admin/users" : "/";
}

export async function login(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const email = field(data, "email");
  const password = String(data.get("password") ?? "");
  const values = { email };
  if (!email || !password) return { error: "Enter your email and password.", values };

  let session: Session;
  try {
    session = await api<Session>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 400)) {
      return { error: "That email and password don't match. Check them and try again.", values };
    }
    return { error: "We couldn't sign you in right now. Please try again in a moment.", values };
  }

  await setSession(session.accessToken, session.user.role, session.expiresIn);
  redirect(homeFor(session.user, safeNext(data.get("next"))));
}

export async function register(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const values = {
    firstName: field(data, "firstName"),
    lastName: field(data, "lastName"),
    email: field(data, "email"),
    role: field(data, "role") === "PROVIDER" ? "PROVIDER" : "TRAVELER",
  };
  const password = String(data.get("password") ?? "");
  if (!values.firstName || !values.lastName || !values.email) return { error: "Fill in your name and email.", values };
  if (password.length < 8) return { error: "Your password needs at least 8 characters.", values };

  let session: Session;
  try {
    session = await api<Session>("/auth/register", { method: "POST", body: JSON.stringify({ ...values, password }) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      return { error: "An account already uses this email. Sign in instead.", values };
    }
    if (e instanceof ApiError && e.status === 400) {
      return { error: "Check your details: the email must be valid and the password at least 8 characters.", values };
    }
    return { error: "We couldn't create your account right now. Please try again in a moment.", values };
  }

  await setSession(session.accessToken, session.user.role, session.expiresIn);
  redirect(homeFor(session.user, safeNext(data.get("next"))));
}

export async function logout() {
  await clearSession();
  redirect("/");
}
