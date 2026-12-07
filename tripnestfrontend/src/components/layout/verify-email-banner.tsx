import { MailIcon } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { getCurrentUser } from "@/lib/session";
import { ResendLinkButton } from "./resend-link-button";

/**
 * A thin strip under the header while the signed-in user hasn't confirmed their email
 * (they can't book or publish a listing until then). Reads the session: wrap it in Suspense.
 */
export async function VerifyEmailBanner() {
  const [me, m] = await Promise.all([getCurrentUser().catch(() => null), getMessages()]);
  if (!me || me.emailVerifiedAt !== null) return null; // undefined: an older API, show nothing
  return (
    <div className="border-t border-border/70 bg-warning-bg">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6 lg:px-8">
        <MailIcon className="size-4 shrink-0 text-warning" aria-hidden />
        <p className="min-w-0 flex-1 text-foreground">{m.verifyEmail.banner(me.email)}</p>
        <ResendLinkButton />
      </div>
    </div>
  );
}
