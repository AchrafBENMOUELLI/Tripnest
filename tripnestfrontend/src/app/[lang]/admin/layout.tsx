import { WorkspaceShell } from "@/components/workspace/workspace-shell";

/** The admin area. proxy.ts only lets admins in; the API checks the role on every call. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell variant="admin">{children}</WorkspaceShell>;
}
