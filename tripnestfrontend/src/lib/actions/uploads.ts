"use server";

import { actionMessages } from "@/i18n/action-messages";
import { API_URL } from "@/lib/api";
import { getToken } from "@/lib/session";

export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Sends one photo (FormData field "file") to the API, which stores it and returns its public link.
 * The API checks the file's real content too; this only gives quick, friendly messages.
 */
export async function uploadPhoto(data: FormData): Promise<UploadResult> {
  const m = (await actionMessages()).upload;
  const file = data.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: m.wrongType };
  if (file.size > MAX_BYTES) return { ok: false, error: m.tooBig };
  if (!TYPES.includes(file.type)) return { ok: false, error: m.wrongType };

  const token = await getToken();
  if (!token) return { ok: false, error: m.failed };
  const body = new FormData();
  body.set("file", file, file.name);
  try {
    // Not api(): it sets a JSON content type, and fetch must set the multipart one itself.
    const res = await fetch(`${API_URL}/uploads/photos`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
    if (res.status === 413) return { ok: false, error: m.tooBig };
    if (res.status === 400) return { ok: false, error: m.wrongType };
    if (!res.ok) return { ok: false, error: m.failed };
    return { ok: true, url: ((await res.json()) as { url: string }).url };
  } catch {
    return { ok: false, error: m.failed };
  }
}
