import { revalidatePath as nextRevalidatePath } from "next/cache";
import { LANGS } from "./config";

/**
 * revalidatePath for routes under app/[lang]. Same arguments as Next's:
 * revalidatePath("/trips"), revalidatePath("/trips/[id]", "page"), revalidatePath("/", "layout").
 */
export function revalidatePath(path: string, type?: "page" | "layout") {
  const inner = path === "/" ? "" : path;
  if (type) {
    nextRevalidatePath(`/[lang]${inner}`, type);
    return;
  }
  for (const lang of LANGS) nextRevalidatePath(`/${lang}${inner}`);
}
