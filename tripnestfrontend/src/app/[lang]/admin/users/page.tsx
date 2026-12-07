import { Suspense } from "react";
import type { Metadata } from "next";
import { UserRowActions } from "@/components/admin/user-row-actions";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PageHeader } from "@/components/workspace/page-header";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { User } from "@/types";
import { RowsSkeleton } from "@/components/shared/skeletons";
import { Pagination } from "@/components/shared/pagination";
import { paginate } from "@/lib/paginate";

export const metadata: Metadata = { title: "Users" };

async function UsersList({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const [allUsers, me] = await Promise.all([pageApi<User[]>("/users", "/admin/users"), getCurrentUser()]);
  const { items: users, ...pages } = paginate(allUsers, page, 10);
  return (
    <div className="flex flex-col gap-8">
      <ul className="flex flex-col gap-2">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-border bg-card p-4">
            <UserAvatar user={u} className="size-11 bg-mint text-forest" />
            <div className="flex min-w-0 flex-1 basis-48 flex-col">
              <span className="font-bold">
                {u.firstName} {u.lastName}
              </span>
              <span className="truncate text-sm text-muted-foreground">{u.email}</span>
              {u.twoFactor && <span className="text-xs font-semibold text-forest">Two-step sign-in on</span>}
              {u.emailVerifiedAt === null && <span className="text-xs font-semibold text-warning">Email not confirmed</span>}
            </div>
            <UserRowActions id={u.id} name={u.firstName} role={u.role} isSelf={u.id === me?.id} twoFactor={u.twoFactor ?? false} />
          </li>
        ))}
      </ul>
      <Pagination {...pages} hrefFor={(n) => (n > 1 ? `/admin/users?page=${n}` : "/admin/users")} />
    </div>
  );
}

export default function AdminUsersPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Users"
        description="Change roles, turn off two-step sign-in for someone who lost their phone, or remove accounts. Deleting a user also removes their bookings, trips and reviews."
      />
      <Suspense fallback={<RowsSkeleton rows={5} thumb="round" label="Loading users" />}>
        <UsersList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
