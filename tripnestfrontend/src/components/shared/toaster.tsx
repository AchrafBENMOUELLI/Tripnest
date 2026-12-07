"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Toast } from "@base-ui/react/toast";
import { CircleAlertIcon, CircleCheckIcon, InfoIcon, XIcon } from "lucide-react";
import { useMessages } from "@/i18n/client";
import { messages } from "@/i18n/messages";
import { FLASH_COOKIE, flashText, readFlash } from "@/lib/flash-keys";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error" | "info";
type ToastOptions = {
  action?: { label: string; onClick: () => void };
  /** Same id: replaces that toast instead of stacking a new one (e.g. one per favorite button). */
  id?: string;
};

/** One manager for the whole site, so any client code can show a toast (see `toast` below). */
const manager = Toast.createToastManager();

function show(type: ToastKind, title: string, options: ToastOptions = {}) {
  return manager.add({
    id: options.id,
    title,
    type,
    // Errors are announced at once by screen readers; the rest politely.
    priority: type === "error" ? "high" : "low",
    // Errors and toasts with a button stay longer, so there's time to read and act.
    timeout: type === "error" || options.action ? 7000 : 4000,
    actionProps: options.action && { children: options.action.label, onClick: options.action.onClick },
  });
}

/**
 * Toast messages after something happened: `toast.success(m.toasts.tripSaved)`.
 * For a Server Action that redirects, call `flash(key)` on the server instead (src/lib/flash.ts).
 */
export const toast = {
  success: (title: string, options?: ToastOptions) => show("success", title, options),
  error: (title: string, options?: ToastOptions) => show("error", title, options),
  info: (title: string, options?: ToastOptions) => show("info", title, options),
  close: (id?: string) => manager.close(id),
};

const ICONS = {
  success: <CircleCheckIcon className="size-5 text-forest" aria-hidden="true" />,
  error: <CircleAlertIcon className="size-5 text-danger" aria-hidden="true" />,
  info: <InfoIcon className="size-5 text-sand-deep" aria-hidden="true" />,
};

function ToastList() {
  const { toasts } = Toast.useToastManager();
  const m = useMessages();
  const rtl = m.lang === "ar";
  return toasts.map((t) => (
    <Toast.Root
      key={t.id}
      toast={t}
      // Swipe towards the screen edge it sits on to dismiss.
      swipeDirection={[rtl ? "left" : "right", "down"]}
      className={cn(
        "pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-4 pe-3 shadow-[0_18px_50px_rgba(22,32,27,0.16)]",
        "translate-x-(--toast-swipe-movement-x) translate-y-(--toast-swipe-movement-y) transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none",
        "data-starting-style:translate-y-3 data-starting-style:opacity-0 data-ending-style:opacity-0 data-limited:hidden",
        t.type === "error" && "border-danger/30",
      )}
    >
      <span className="mt-0.5 shrink-0">{ICONS[(t.type as ToastKind | undefined) ?? "info"]}</span>
      <Toast.Content className="flex min-w-0 flex-1 flex-col gap-2">
        <Toast.Title className="text-[0.9375rem] font-semibold leading-snug text-ink" />
        {t.actionProps && (
          <Toast.Action className="w-fit rounded-full bg-mint px-3 py-1 text-sm font-bold text-forest hover:bg-brand hover:text-on-brand focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />
        )}
      </Toast.Content>
      <Toast.Close
        aria-label={m.toasts.close}
        className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-ink focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <XIcon className="size-4" aria-hidden="true" />
      </Toast.Close>
    </Toast.Root>
  ));
}

/** Shows the toast a Server Action left before redirecting here (flash cookie), then deletes the cookie. */
function FlashToast() {
  const pathname = usePathname();
  const { lang } = useMessages();
  useEffect(() => {
    const key = readFlash(document.cookie);
    if (!key) return;
    document.cookie = `${FLASH_COOKIE}=; path=/; max-age=0; samesite=lax`;
    toast.success(flashText(key, messages[lang]));
  }, [pathname, lang]);
  return null;
}

/** Placed once, in the root layout. Bottom corner: right in English and French, left in Arabic. */
export function Toaster() {
  const m = useMessages();
  return (
    <Toast.Provider toastManager={manager} limit={4}>
      <Toast.Portal>
        <Toast.Viewport
          aria-label={m.toasts.region}
          className="pointer-events-none fixed bottom-4 end-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col-reverse gap-2 outline-none"
        >
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
      {/* usePathname() needs a Suspense boundary in the root layout (Cache Components). */}
      <Suspense fallback={null}>
        <FlashToast />
      </Suspense>
    </Toast.Provider>
  );
}
