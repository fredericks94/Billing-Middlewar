export function BridgeLogo({ className }: { className?: string }) {
  return (
    <div className={`flex h-8 w-8 items-center justify-center rounded-lg bg-primary ${className || ""}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        {/* Left tower */}
        <path d="M5 19V7" />
        <path d="M5 7L5 5" />
        {/* Right tower */}
        <path d="M19 19V7" />
        <path d="M19 7L19 5" />
        {/* Main cables (catenary curves) */}
        <path d="M5 5C5 5 8 9 12 9C16 9 19 5 19 5" />
        {/* Deck */}
        <path d="M2 19h20" />
        {/* Suspension cables from left tower */}
        <path d="M5 7L3 19" />
        <path d="M5 7L7 19" />
        {/* Suspension cables from right tower */}
        <path d="M19 7L17 19" />
        <path d="M19 7L21 19" />
        {/* Vertical hangers */}
        <path d="M9 8.5V19" />
        <path d="M12 9V19" />
        <path d="M15 8.5V19" />
      </svg>
    </div>
  );
}

export function BridgeLogoWithText({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const textColor = variant === "dark" ? "text-foreground" : "text-sidebar-foreground";
  
  return (
    <div className="flex items-center gap-2">
      <BridgeLogo />
      <span className={textColor}>
        <span className="text-lg font-normal tracking-tight">JT</span>
        <span className="text-lg font-extrabold tracking-tight">BRIDGE</span>
      </span>
    </div>
  );
}
