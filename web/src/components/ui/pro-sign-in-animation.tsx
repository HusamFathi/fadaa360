import type { ReactNode } from "react"
import { GhibliSceneBackground } from "@/components/ui/ghibli-scene-background"
import { cn } from "@/lib/utils"

// Page background for the sign-in screens: an illustration of 360 Space at dusk, in the brand colors, that
// slides in layers with the mouse (see ghibli-scene-background.tsx). Put the form in `children`.
export function PortalBackdrop({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative isolate min-h-svh overflow-hidden text-white",
        "bg-[color-mix(in_oklch,var(--secondary),black_45%)]",
        className,
      )}
    >
      <GhibliSceneBackground className="-z-10" />
      {children}
    </div>
  )
}

export default PortalBackdrop
