"use server";

import { revalidatePath } from "@/i18n/revalidate";
import { actionMessages } from "@/i18n/action-messages";
import { authApi } from "@/lib/session";

export type ProfileState = { ok?: boolean; error?: string } | undefined;

export async function updateProfile(_prev: ProfileState, data: FormData): Promise<ProfileState> {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const firstName = text("firstName");
  const lastName = text("lastName");
  const phone = text("phone");
  const avatarUrl = text("avatarUrl");
  const t = (await actionMessages()).profile;
  if (!firstName || !lastName) return { error: t.errorNames };
  if (phone.length > 30) return { error: t.errorPhone };
  if (avatarUrl && !/^https?:\/\/\S+$/.test(avatarUrl)) return { error: t.errorPhoto };
  try {
    await authApi("/users/me", { method: "PATCH", body: JSON.stringify({ firstName, lastName, phone: phone || null, avatarUrl: avatarUrl || null }) });
  } catch {
    return { error: t.errorSave };
  }
  revalidatePath("/", "layout"); // the header shows the name
  return { ok: true };
}
