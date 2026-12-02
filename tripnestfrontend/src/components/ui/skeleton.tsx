import { cn } from "cn"

/** A placeholder shape shown while data loads. The shimmer lives in globals.css (.skeleton). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden="true" className={cn("skeleton rounded-md", className)} {...props} />
}

export { Skeleton }
