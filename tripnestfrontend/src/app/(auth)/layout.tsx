import { Logo } from "@/components/brand/logo";
import { Photo } from "@/components/shared/photo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,46%)]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <main className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>

      {/* Brand panel, desktop only */}
      <aside className="relative hidden overflow-hidden bg-forest p-12 text-white lg:flex lg:flex-col lg:justify-end">
        <Photo alt="" seed={0} className="absolute inset-0 opacity-15" />
        <div className="relative flex max-w-md flex-col gap-4">
          <p className="font-display text-5xl leading-[1.05] tracking-[-0.02em]">
            Plan the trip, <em className="text-sand">not the logistics.</em>
          </p>
          <p className="text-lg leading-relaxed text-[#d6e4db]">
            Stays and experiences with local hosts, booked and organized in one place.
          </p>
        </div>
      </aside>
    </div>
  );
}
