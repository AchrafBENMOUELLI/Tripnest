import { WorkspaceShell } from "@/components/workspace/workspace-shell";

/** The host workspace. proxy.ts only lets hosts and admins in. */
export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell variant="provider">{children}</WorkspaceShell>;
}
