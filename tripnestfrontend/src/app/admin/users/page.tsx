import { Suspense } from "react";
import type { Metadata } from "next";
import { UserRowActions } from "@/components/admin/user-row-actions";
import { PageHeader } from "@/components/workspace/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser, pageApi } from "@/lib/session";
import type { User } from "@/types";

export const metadata: Metadata = { title: "Users" };

async function UsersList() {
  const [users, me] = await Promise.all([pageApi<User[]>("/users", "/admin/users"), getCurrentUser()]);
  return (
    <ul className="flex flex-col gap-2">
      {users.map((u) => (
        <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-border bg-white p-4">
          <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-mint font-bold text-forest">
            {u.firstName[0]}
            {u.lastName[0]}
          </span>
          <div className="flex min-w-0 flex-1 basis-48 flex-col">
            <span className="font-bold">
              {u.firstName} {u.lastName}
            </span>
            <span className="truncate text-sm text-muted-foreground">{u.email}</span>
          </div>
          <UserRowActions id={u.id} name={u.firstName} role={u.role} isSelf={u.id === me?.id} />
        </li>
      ))}
    </ul>
  );
}

export default function AdminUsersPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Users" description="Change roles or remove accounts. Deleting a user also removes their bookings, trips and reviews." />
      <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
        <UsersList />
      </Suspense>
    </div>
  );
}
