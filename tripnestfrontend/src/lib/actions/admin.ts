"use server";

import { revalidatePath } from "@/i18n/revalidate";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/session";
import type { Role } from "@/types";

export type AdminResult = { ok: true } | { ok: false; error: string };
export type AdminFormState = { ok?: boolean; error?: string; values?: Record<string, string> } | undefined;

/** The API's message when it's meant for people (400/409), else a generic one. */
function apiMessage(e: unknown, fallback: string) {
  return e instanceof ApiError && (e.status === 400 || e.status === 409) ? e.message : fallback;
}

export async function setUserRole(id: number, role: Role): Promise<AdminResult> {
  try {
    await authApi(`/users/${id}/role`, { method: "PATCH", body: JSON.stringify({ role }) });
  } catch (e) {
    return { ok: false, error: apiMessage(e, "We couldn't change this role.") };
  }
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function deleteUser(id: number): Promise<AdminResult> {
  try {
    await authApi(`/users/${id}`, { method: "DELETE" });
  } catch (e) {
    return { ok: false, error: apiMessage(e, "We couldn't delete this user.") };
  }
  revalidatePath("/admin/users");
  return { ok: true };
}

/** For someone who lost their phone and their recovery codes: they sign in with the password again. */
export async function turnOffTwoFactor(id: number): Promise<AdminResult> {
  try {
    await authApi(`/users/${id}/two-factor`, { method: "DELETE" });
  } catch (e) {
    return { ok: false, error: apiMessage(e, "We couldn't turn off two-step sign-in.") };
  }
  revalidatePath("/admin/users");
  return { ok: true };
}

/** "Sidi Bou Said" -> "sidi-bou-said" (accents removed): the URL name of a place. */
function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // the accents NFD split off
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-") // runs of other characters become one dash...
    .replace(/^-/, "") // ...so at most one dash to trim at each end
    .replace(/-$/, "");
}

export async function createCountry(_prev: AdminFormState, data: FormData): Promise<AdminFormState> {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const values = { name: text("name"), code: text("code").toUpperCase(), currency: text("currency").toUpperCase() };
  if (values.name.length < 2) return { error: "Enter the country's name.", values };
  if (!/^[A-Z]{2}$/.test(values.code)) return { error: "The country code has 2 letters, like TN, MA or FR.", values };
  if (!/^[A-Z]{3}$/.test(values.currency)) return { error: "The currency code has 3 letters, like TND, MAD or EUR.", values };
  try {
    await authApi("/countries", { method: "POST", body: JSON.stringify({ ...values, slug: slugify(values.name) }) });
  } catch (e) {
    return { error: apiMessage(e, "We couldn't add this country."), values };
  }
  revalidatePath("/admin/places");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createDestination(_prev: AdminFormState, data: FormData): Promise<AdminFormState> {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const values = {
    name: text("name"),
    region: text("region"),
    description: text("description"),
    imageUrl: text("imageUrl"),
    countryId: text("countryId"),
  };
  if (values.name.length < 2) return { error: "Enter the destination's name.", values };
  if (values.region.length < 2) return { error: "Enter its region (state, governorate...).", values };
  if (values.description.length < 10) return { error: "Describe it in at least 10 characters.", values };
  if (!values.countryId) return { error: "Choose its country.", values };
  try {
    await authApi("/destinations", {
      method: "POST",
      body: JSON.stringify({
        name: values.name,
        slug: slugify(values.name),
        region: values.region,
        description: values.description,
        countryId: Number(values.countryId),
        ...(values.imageUrl ? { imageUrl: values.imageUrl } : {}),
      }),
    });
  } catch (e) {
    return { error: apiMessage(e, "We couldn't add this destination."), values };
  }
  revalidatePath("/admin/places");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---- Editing and deleting places. Slugs (the URL names) stay the same, so links keep working. ----

export async function updateCountry(id: number, _prev: AdminFormState, data: FormData): Promise<AdminFormState> {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const values = { name: text("name"), currency: text("currency").toUpperCase() };
  if (values.name.length < 2) return { error: "Enter the country's name.", values };
  if (!/^[A-Z]{3}$/.test(values.currency)) return { error: "The currency code has 3 letters, like TND or EUR.", values };
  try {
    await authApi(`/countries/${id}`, { method: "PATCH", body: JSON.stringify(values) });
  } catch (e) {
    return { error: apiMessage(e, "We couldn't save this country."), values };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteCountry(id: number): Promise<AdminResult> {
  try {
    await authApi(`/countries/${id}`, { method: "DELETE" });
  } catch (e) {
    return { ok: false, error: apiMessage(e, "We couldn't delete this country.") };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateDestination(id: number, _prev: AdminFormState, data: FormData): Promise<AdminFormState> {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const values = { name: text("name"), region: text("region"), description: text("description"), imageUrl: text("imageUrl") };
  if (values.name.length < 2) return { error: "Enter the destination's name.", values };
  if (values.region.length < 2) return { error: "Enter its region.", values };
  if (values.description.length < 10) return { error: "Describe it in at least 10 characters.", values };
  if (values.imageUrl && !/^https?:\/\/\S+$/.test(values.imageUrl)) return { error: "The photo link must start with https://", values };
  try {
    await authApi(`/destinations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ ...values, imageUrl: values.imageUrl || undefined }),
    });
  } catch (e) {
    return { error: apiMessage(e, "We couldn't save this destination."), values };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteDestination(id: number): Promise<AdminResult> {
  try {
    await authApi(`/destinations/${id}`, { method: "DELETE" });
  } catch (e) {
    return { ok: false, error: apiMessage(e, "We couldn't delete this destination.") };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
