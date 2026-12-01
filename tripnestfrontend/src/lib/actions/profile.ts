"use server";

import { revalidatePath } from "next/cache";
import { authApi } from "@/lib/session";

export type ProfileState = { ok?: boolean; error?: string } | undefined;

export async function updateProfile(_prev: ProfileState, data: FormData): Promise<ProfileState> {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const firstName = text("firstName");
  const lastName = text("lastName");
  const phone = text("phone");
  const avatarUrl = text("avatarUrl");
  if (!firstName || !lastName) return { error: "First and last name are required." };
  if (phone.length > 30) return { error: "The phone number is too long." };
  if (avatarUrl && !/^https?:\/\/\S+$/.test(avatarUrl)) return { error: "The photo link must start with https://" };
  try {
    await authApi("/users/me", { method: "PATCH", body: JSON.stringify({ firstName, lastName, phone: phone || null, avatarUrl: avatarUrl || null }) });
  } catch {
    return { error: "We couldn't save your profile. Please try again." };
  }
  revalidatePath("/", "layout"); // the header shows the name
  return { ok: true };
}
