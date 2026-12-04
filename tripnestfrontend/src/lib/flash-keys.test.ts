import { describe, expect, it } from "vitest";
import { messages } from "@/i18n/messages";
import { FLASH_KEYS, flashText, isFlashKey, readFlash } from "./flash-keys";

describe("flash toasts", () => {
  it("reads the flash key from a cookie header, among other cookies", () => {
    expect(readFlash("tn_lang=fr; tn_flash=tripSaved; other=1")).toBe("tripSaved");
    expect(readFlash("tn_flash=signedIn")).toBe("signedIn");
  });

  it("ignores a missing, empty or unknown flash (nothing to show)", () => {
    expect(readFlash("")).toBeNull();
    expect(readFlash("tn_lang=ar")).toBeNull();
    expect(readFlash("tn_flash=")).toBeNull();
    expect(readFlash("tn_flash=<script>")).toBeNull();
    expect(isFlashKey("deleteEverything")).toBe(false);
  });

  it("has a text for every flash key in every language", () => {
    for (const lang of ["en", "fr", "ar"] as const) {
      for (const key of FLASH_KEYS) {
        const text = flashText(key, messages[lang]);
        expect(typeof text, `${lang}.${key}`).toBe("string");
        expect(text.length, `${lang}.${key}`).toBeGreaterThan(2);
      }
    }
  });
});
