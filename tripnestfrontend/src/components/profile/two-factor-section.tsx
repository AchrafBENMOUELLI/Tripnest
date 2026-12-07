"use client";

import { useState, useTransition } from "react";
import { CopyIcon, DownloadIcon, ShieldCheckIcon } from "lucide-react";
import { Field, FormError } from "@/components/auth/form-parts";
import { toast } from "@/components/shared/toaster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { confirmTwoFactor, disableTwoFactor, makeRecoveryCodes, startTwoFactor } from "@/lib/actions/two-factor";

type Setup = { secret: string; qrCode: string };
/** What the section shows besides its status: a form, or the recovery codes (once). */
type View = { name: "idle" } | { name: "setup"; setup: Setup } | { name: "codes"; codes: string[] } | { name: "off" } | { name: "newCodes" };

/** "ABCDEFGH..." -> "ABCD EFGH ...": easier to type into an app. */
const groups = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

export function TwoFactorSection({ enabled, codesLeft, email }: { enabled: boolean; codesLeft: number; email: string }) {
  const m = useMessages();
  const t = m.profile.twoFactor;
  const [view, setView] = useState<View>({ name: "idle" });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run<T extends { ok: boolean }>(action: () => Promise<T>, done: (result: Extract<T, { ok: true }>) => void) {
    setError(undefined);
    startTransition(async () => {
      const result = await action();
      if (result.ok) done(result as Extract<T, { ok: true }>);
      else setError((result as unknown as { error: string }).error);
    });
  }
  const show = (next: View) => {
    setError(undefined);
    setView(next);
  };
  const code = (data: FormData) => String(data.get("code") ?? "");

  return (
    <section aria-labelledby="two-factor-title" className="rounded-3xl border border-border bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-3 pb-3">
        <h2 id="two-factor-title" className="text-xl font-extrabold">
          {t.title}
        </h2>
        <Badge variant={enabled ? "success" : "secondary"}>{enabled ? t.on : t.off}</Badge>
      </div>
      <p className="max-w-prose text-muted-foreground">{t.intro}</p>

      <div className="flex flex-col gap-5 pt-6">
        {view.name === "codes" ? (
          <RecoveryCodes codes={view.codes} email={email} onDone={() => show({ name: "idle" })} />
        ) : view.name === "setup" ? (
          <form action={(data) => run(() => confirmTwoFactor(code(data)), (r) => show({ name: "codes", codes: r.recoveryCodes }))} className="flex flex-col gap-5">
            <p className="text-sm text-muted-foreground">{t.apps}</p>
            <div className="flex flex-col gap-3">
              <p className="font-semibold">{t.scan}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made by the server action */}
              <img src={view.setup.qrCode} alt={t.qrAlt} width={184} height={184} className="rounded-xl border border-border bg-white p-2" />
              <p className="text-sm text-muted-foreground">{t.typeKey}</p>
              <code dir="ltr" className="w-fit break-all rounded-lg bg-muted px-3 py-2 font-mono text-sm tracking-wider">
                {groups(view.setup.secret)}
              </code>
            </div>
            <p className="font-semibold">{t.enterCode}</p>
            <FormError message={error} />
            <div className="max-w-xs">
              <Field label={t.code} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? t.confirming : t.confirm}
              </Button>
              <Button type="button" variant="ghost" onClick={() => show({ name: "idle" })}>
                {t.cancel}
              </Button>
            </div>
          </form>
        ) : !enabled ? (
          <div className="flex flex-col items-start gap-3">
            <FormError message={error} />
            <Button disabled={pending} onClick={() => run(startTwoFactor, (r) => show({ name: "setup", setup: r }))}>
              <ShieldCheckIcon aria-hidden="true" />
              {pending ? t.starting : t.turnOn}
            </Button>
          </div>
        ) : view.name === "off" || view.name === "newCodes" ? (
          <form
            action={(data) =>
              view.name === "off"
                ? run(() => disableTwoFactor(code(data)), () => {
                    toast.success(m.toasts.twoFactorOff);
                    show({ name: "idle" });
                  })
                : run(() => makeRecoveryCodes(code(data)), (r) => {
                    toast.success(m.toasts.recoveryCodesMade);
                    show({ name: "codes", codes: r.recoveryCodes });
                  })
            }
            className="flex flex-col gap-4"
          >
            <p className="max-w-prose">{view.name === "off" ? t.turnOffText : t.newCodesText}</p>
            <FormError message={error} />
            <div className="max-w-xs">
              <Field label={t.codeOrRecovery} name="code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} maxLength={32} required autoFocus />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" variant={view.name === "off" ? "destructive" : "default"} disabled={pending}>
                {view.name === "off" ? (pending ? t.turningOff : t.confirmOff) : pending ? t.making : t.confirmNew}
              </Button>
              <Button type="button" variant="ghost" onClick={() => show({ name: "idle" })}>
                {t.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-muted-foreground">{t.codesLeft(codesLeft)}</p>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => show({ name: "newCodes" })}>
                {t.newCodes}
              </Button>
              <Button variant="ghost" className="text-danger" onClick={() => show({ name: "off" })}>
                {t.turnOff}
              </Button>
            </div>
            <p className="max-w-prose text-sm text-muted-foreground">{t.lostBoth}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Shown once, right after they are made: the API keeps only their hashes. */
function RecoveryCodes({ codes, email, onDone }: { codes: string[]; email: string; onDone: () => void }) {
  const m = useMessages();
  const t = m.profile.twoFactor;
  const text = `${t.codesFile}\n${email}\n\n${codes.join("\n")}\n`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      toast.success(t.copied);
    } catch {
      toast.error(t.errorFailed);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "tripnest-recovery-codes.txt" });
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-bold">{t.codesTitle}</h3>
      <p className="max-w-prose text-muted-foreground">{t.codesText}</p>
      <ul dir="ltr" className="grid w-fit grid-cols-2 gap-x-8 gap-y-2 rounded-2xl bg-muted px-6 py-4 font-mono text-base">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={copy}>
          <CopyIcon aria-hidden="true" />
          {t.copy}
        </Button>
        <Button variant="outline" onClick={download}>
          <DownloadIcon aria-hidden="true" />
          {t.download}
        </Button>
        <Button onClick={onDone}>{t.done}</Button>
      </div>
    </div>
  );
}
