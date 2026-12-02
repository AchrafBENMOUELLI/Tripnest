"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/session";
import type { ListingType } from "@/types";

export type ListingFormValues = {
  type: ListingType;
  title: string;
  description: string;
  destinationId: string;
  price: string;
  maxGuests: string;
  durationHours: string;
  address: string;
  imageUrls: string;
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
    maxGuests: text("maxGuests"),
    durationHours: text("durationHours"),
    address: text("address"),
    imageUrls: text("imageUrls"),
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
function validate(v: ListingFormValues) {
  const f: FieldErrors = {};
  const int = (s: string) => (/^\d+$/.test(s) ? Number(s) : Number.NaN);
  if (v.title.length < 3 || v.title.length > 120) f.title = "Use 3 to 120 characters.";
  if (v.description.length < 10 || v.description.length > 5000) f.description = "Describe it in at least 10 characters.";
  if (!v.destinationId) f.destinationId = "Choose where it is.";
  const price = Number(v.price);
  if (!v.price || !(price > 0) || price > 100_000) f.price = "Enter a price above 0.";
  const guests = int(v.maxGuests);
  if (!(guests >= 1 && guests <= 100)) f.maxGuests = "Between 1 and 100.";
  if (v.type === "EXPERIENCE" && v.durationHours) {
    const hours = int(v.durationHours);
    if (!(hours >= 1 && hours <= 72)) f.durationHours = "Whole hours, 1 to 72.";
  }
  if (v.address.length > 200) f.address = "Keep it under 200 characters.";
  const urls = v.imageUrls.split(/\s+/).filter(Boolean);
  if (urls.length > 20) f.imageUrls = "20 photos at most.";
  else if (urls.some((u) => !isUrl(u))) f.imageUrls = "Each line must be a full link starting with https://";
  return Object.keys(f).length ? f : null;
}

function body(v: ListingFormValues, isNew: boolean) {
  return {
    ...(isNew ? { type: v.type } : {}),
    title: v.title,
    description: v.description,
    destinationId: Number(v.destinationId),
    price: Number(v.price),
    maxGuests: Number(v.maxGuests),
    ...(v.type === "EXPERIENCE" && v.durationHours ? { durationHours: Number(v.durationHours) } : {}),
    ...(v.address || !isNew ? { address: v.address } : {}),
    imageUrls: v.imageUrls.split(/\s+/).filter(Boolean),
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
  const invalid = validate(values);
  if (invalid) return { fieldErrors: invalid, error: "Some fields need a fix.", values };

  try {
    await authApi(id ? `/listings/${id}` : "/listings", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(body(values, !id)),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      return { error: "Some fields need a fix.", fieldErrors: apiFieldErrors(e.message), values };
    }
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) {
      return { error: "You can only edit your own listings.", values };
    }
    return { error: "We couldn't save the listing. Please try again in a moment.", values };
  }
  revalidatePath("/provider", "layout");
  redirect(`/provider/listings?saved=${id ? "updated" : "created"}`);
}

export type SimpleResult = { ok: true } | { ok: false; error: string };

/** Show or hide a listing in search. */
export async function setListingActive(id: number, isActive: boolean): Promise<SimpleResult> {
  try {
    await authApi(`/listings/${id}`, { method: "PATCH", body: JSON.stringify({ isActive }) });
  } catch {
    return { ok: false, error: "We couldn't update this listing. Please try again." };
  }
  revalidatePath("/provider", "layout");
  revalidatePath("/admin/listings");
  return { ok: true };
}

export async function deleteListing(id: number): Promise<SimpleResult> {
  try {
    await authApi(`/listings/${id}`, { method: "DELETE" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      return { ok: false, error: "It has bookings, so it can't be deleted. Hide it instead." };
    }
    return { ok: false, error: "We couldn't delete this listing. Please try again." };
  }
  revalidatePath("/provider", "layout");
  revalidatePath("/admin/listings");
  return { ok: true };
}
