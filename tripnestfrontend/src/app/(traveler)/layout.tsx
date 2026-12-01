import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

/** Traveler pages (signed-in only, see proxy.ts) share the public header and footer. */
export default function TravelerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-10 pb-20 sm:px-6 lg:px-8">{children}</main>
      <SiteFooter />
    </>
  );
}
