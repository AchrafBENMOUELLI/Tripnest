import type { Lang } from "../config";
import { ar } from "./ar";
import { en, type Messages } from "./en";
import { fr } from "./fr";

export type { Messages };
export const messages: Record<Lang, Messages> = { en, fr, ar };
