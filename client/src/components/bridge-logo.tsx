export function BridgeLogo({ className }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center ${className || ""}`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className="h-8 w-8"
      >
        {/* Orange rounded rectangle background */}
        <rect x="0" y="0" width="48" height="48" rx="8" fill="#E26B3C" />
        
        {/* Bridge structure in white */}
        <g stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Left tower */}
          <path d="M14 38V12" />
          {/* Right tower */}
          <path d="M34 38V12" />
          
          {/* Main catenary cable */}
          <path d="M6 14C6 14 14 24 24 24C34 24 42 14 42 14" />
          
          {/* Deck */}
          <path d="M6 38H42" />
          
          {/* Left diagonal cable to corner */}
          <path d="M14 12L6 38" />
          {/* Right diagonal cable to corner */}
          <path d="M34 12L42 38" />
          
          {/* Vertical hangers from cable to deck */}
          <path d="M19 22V38" />
          <path d="M24 24V38" />
          <path d="M29 22V38" />
        </g>
      </svg>
    </div>
  );
}

export function BridgeLogoWithText({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const textColor = variant === "dark" ? "text-slate-800 dark:text-slate-200" : "text-white";
  
  return (
    <div className="flex items-center gap-2">
      <BridgeLogo />
      <span className={textColor}>
        <span className="text-lg font-light tracking-tight">JT</span>
        <span className="text-lg font-black tracking-tight">BRIDGE</span>
      </span>
    </div>
  );
}
