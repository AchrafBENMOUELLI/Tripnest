import { cn } from "@/lib/utils";

type AvatarUser = { firstName: string; lastName: string; avatarUrl?: string | null };

/**
 * A person's photo, or their initials on a colored circle when they have none.
 * Decorative: the name is always written next to it, so it's hidden from screen readers.
 * Size and colors come from className (e.g. "size-11 bg-mint text-forest").
 */
export function UserAvatar({ user, className }: { user: AvatarUser; className?: string }) {
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand font-bold text-on-brand", className)}
    >
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- any host the user links to
        <img src={user.avatarUrl} alt="" className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}
