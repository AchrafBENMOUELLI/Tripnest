"use client";

import { useRef, useState, useTransition } from "react";
import { CameraIcon, Trash2Icon } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { toast } from "@/components/shared/toaster";
import { uploadPhoto } from "@/lib/actions/uploads";

/** Profile photo: upload one (saved by the API) or remove it. Sent with the form as a hidden "avatarUrl" field. */
export function AvatarField({ initial, firstName, lastName }: { initial: string; firstName: string; lastName: string }) {
  const m = useMessages();
  const [url, setUrl] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-2 text-sm font-bold">{m.profile.photo}</legend>
      <input type="hidden" name="avatarUrl" value={url} />
      <div className="flex flex-wrap items-center gap-4">
        <UserAvatar user={{ firstName, lastName, avatarUrl: url || null }} className="size-16 text-xl" />
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setError(null);
            startTransition(async () => {
              const data = new FormData();
              data.set("file", file);
              const result = await uploadPhoto(data);
              if (result.ok) {
                setUrl(result.url);
                toast.success(m.toasts.photoUploaded);
              } else setError(result.error);
              if (input.current) input.current.value = "";
            });
          }}
        />
        <Button type="button" variant="outline" disabled={pending} onClick={() => input.current?.click()}>
          <CameraIcon data-icon="inline-start" aria-hidden="true" />
          {pending ? m.listingForm.uploading : m.upload.changePhoto}
        </Button>
        {url && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => {
              setUrl("");
              toast.info(m.toasts.photoRemoved);
            }}>
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            {m.upload.removePhoto}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{m.profile.photoHint}</p>
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
