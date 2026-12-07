import Link from "next/link";
import { cn } from "@/lib/utils";

/** The arch mark: a doorway, the brand's one Mediterranean nod. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("flex size-9 items-center justify-center rounded-[11px] bg-brand text-on-brand", className)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 21V11a7 7 0 0 1 14 0v10" />
        <path d="M9 21v-6a3 3 0 0 1 6 0v6" />
      </svg>
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 text-[1.375rem] font-extrabold tracking-[-0.03em] text-forest", className)}>
      <LogoMark />
      {/* Very small phones, or bigger text on a phone: the mark alone; the name stays for screen readers */}
      <span className="max-[24rem]:sr-only reading:max-sm:sr-only">tripnest</span>
    </Link>
  );
}
