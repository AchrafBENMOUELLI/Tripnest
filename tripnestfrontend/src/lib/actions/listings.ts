"use server";

import { flash } from "@/lib/flash";
import { revalidatePath } from "@/i18n/revalidate";
import { redirect } from "next/navigation";
import { actionMessages } from "@/i18n/action-messages";
import type { Messages } from "@/i18n/messages";
import { ApiError } from "@/lib/api";
import { translateApiError } from "@/lib/api-errors";
import { authApi } from "@/lib/session";
import type { CancellationPolicy, ListingType } from "@/types";

export type ListingFormValues = {
  type: ListingType;
  title: string;
  description: string;
  destinationId: string;
  price: string;
  /** Stays only; "" = the normal price. */
  weekendPrice: string;
  cancellationPolicy: CancellationPolicy;
  maxGuests: string;
  durationHours: string;
  address: string;
  imageUrls: string;
  /** "" when not on the map. */
  latitude: string;
  longitude: string;
};

export type FieldErrors = Partial<Record<keyof ListingFormValues, string>>;

export type ListingFormState = {
  error?: string;
  fieldErrors?: FieldErrors;
  values?: ListingFormValues;
} | undefined;

function read(data: FormData): ListingFormValues {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  return {
    type: text("type") === "EXPERIENCE" ? "EXPERIENCE" : "STAY",
    title: text("title"),
    description: text("description"),
    destinationId: text("destinationId"),
    price: text("price"),
    weekendPrice: text("weekendPrice"),
    cancellationPolicy: (["MODERATE", "STRICT"] as const).find((p) => p === text("cancellationPolicy")) ?? "FLEXIBLE",
    maxGuests: text("maxGuests"),
    durationHours: text("durationHours"),
    address: text("address"),
    imageUrls: text("imageUrls"),
    latitude: text("latitude"),
    longitude: text("longitude"),
  };
}

const isUrl = (s: string) => {
  try {
    return ["http:", "https:"].includes(new URL(s).protocol);
  } catch {
    return false;
  }
};

/** Same rules as the API (tripnestbackend listing.dto.ts), with messages written for hosts. */
function validate(v: ListingFormValues, e: Messages["listingForm"]["errors"]) {
  const f: FieldErrors = {};
  const int = (s: string) => (/^\d+$/.test(s) ? Number(s) : Number.NaN);
  if (v.title.length < 3 || v.title.length > 120) f.title = e.title;
  if (v.description.length < 10 || v.description.length > 5000) f.description = e.description;
  if (!v.destinationId) f.destinationId = e.destination;
  const price = Number(v.price);
  if (!v.price || !(price > 0) || price > 100_000) f.price = e.price;
  const weekend = Number(v.weekendPrice);
  if (v.type === "STAY" && v.weekendPrice && !(weekend > 0 && weekend <= 100_000)) f.weekendPrice = e.weekendPrice;
  const guests = int(v.maxGuests);
  if (!(guests >= 1 && guests <= 100)) f.maxGuests = e.guests;
  if (v.type === "EXPERIENCE" && v.durationHours) {
    const hours = int(v.durationHours);
    if (!(hours >= 1 && hours <= 72)) f.durationHours = e.hours;
  }
  if (v.address.length > 200) f.address = e.address;
  const urls = v.imageUrls.split(/\s+/).filter(Boolean);
  if (urls.length > 20) f.imageUrls = e.tooManyPhotos;
  else if (urls.some((u) => !isUrl(u))) f.imageUrls = e.badLink;
  return Object.keys(f).length ? f : null;
}

function body(v: ListingFormValues, isNew: boolean) {
  return {
    ...(isNew ? { type: v.type } : {}),
    title: v.title,
    description: v.description,
    destinationId: Number(v.destinationId),
    price: Number(v.price),
    // Stays: a weekend price, or none (null clears it on an update).
    ...(v.type === "STAY" && v.weekendPrice
      ? { weekendPrice: Number(v.weekendPrice) }
      : v.type === "STAY" && !isNew
        ? { weekendPrice: null }
        : {}),
    maxGuests: Number(v.maxGuests),
    cancellationPolicy: v.cancellationPolicy,
    ...(v.type === "EXPERIENCE" && v.durationHours ? { durationHours: Number(v.durationHours) } : {}),
    ...(v.address || !isNew ? { address: v.address } : {}),
    imageUrls: v.imageUrls.split(/\s+/).filter(Boolean),
    // A pin, or none: null clears it on an update.
    ...(v.latitude && v.longitude
      ? { latitude: Number(v.latitude), longitude: Number(v.longitude) }
      : isNew
        ? {}
        : { latitude: null, longitude: null }),
  };
}

/** API validation messages look like "title: Too small...": put each one next to its field. */
function apiFieldErrors(message: string): FieldErrors {
  const out: Record<string, string> = {};
  for (const part of message.split(", ")) {
    const [field, ...rest] = part.split(": ");
    if (rest.length) out[field.split(".")[0]] = rest.join(": ");
  }
  return out;
}

/** Create (no id) or update a listing, then go back to the listings page. */
export async function saveListing(id: number | null, _prev: ListingFormState, data: FormData): Promise<ListingFormState> {
  const values = read(data);
  const e = (await actionMessages()).listingForm.errors;
  const invalid = validate(values, e);
  if (invalid) return { fieldErrors: invalid, error: e.fix, values };

  try {
    await authApi(id ? `/listings/${id}` : "/listings", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(body(values, !id)),
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) {
      return { error: e.fix, fieldErrors: apiFieldErrors(err.message), values };
    }
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
      // An unconfirmed email has its own message ("Confirm your email first").
      const m = await actionMessages();
      return { error: (err.status === 403 && translateApiError(err.message, m.apiErrors)) || e.notYours, values };
    }
    return { error: e.saveFailed, values };
  }
  revalidatePath("/provider", "layout");
  await flash(id ? "listingUpdated" : "listingCreated");
  redirect("/provider/listings");
}

export type SimpleResult = { ok: true } | { ok: false; error: string };

/** Show or hide a listing in search. */
export async function setListingActive(id: number, isActive: boolean): Promise<SimpleResult> {
  const t = (await actionMessages()).host.errors;
  try {
    await authApi(`/listings/${id}`, { method: "PATCH", body: JSON.stringify({ isActive }) });
  } catch {
    return { ok: false, error: t.updateFailed };
  }
  revalidatePath("/provider", "layout");
  revalidatePath("/admin/listings");
  return { ok: true };
}

export async function deleteListing(id: number): Promise<SimpleResult> {
  const t = (await actionMessages()).host.errors;
  try {
    await authApi(`/listings/${id}`, { method: "DELETE" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      return { ok: false, error: t.hasBookings };
    }
    return { ok: false, error: t.deleteFailed };
  }
  revalidatePath("/provider", "layout");
  revalidatePath("/admin/listings");
  return { ok: true };
}
