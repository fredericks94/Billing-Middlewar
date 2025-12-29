import logoImage from "@assets/IMG_7710_1766982895554.jpeg";

export function BridgeIcon({ className }: { className?: string }) {
  return (
    <div className={`flex h-9 w-9 items-center justify-center rounded-lg bg-primary overflow-hidden ${className || ""}`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className="h-full w-full p-1.5"
      >
        <g stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Left tower */}
          <path d="M12 40V10" />
          {/* Right tower */}
          <path d="M36 40V10" />
          
          {/* Main catenary cable */}
          <path d="M4 12C4 12 12 24 24 24C36 24 44 12 44 12" />
          
          {/* Deck */}
          <path d="M4 40H44" />
          
          {/* Left diagonal cable */}
          <path d="M12 10L4 40" />
          {/* Right diagonal cable */}
          <path d="M36 10L44 40" />
          
          {/* Vertical hangers */}
          <path d="M18 21V40" />
          <path d="M24 24V40" />
          <path d="M30 21V40" />
        </g>
      </svg>
    </div>
  );
}

export function BridgeLogo({ className }: { className?: string }) {
  return (
    <img 
      src={logoImage} 
      alt="JT Bridge" 
      className={`h-9 w-auto object-contain ${className || ""}`}
    />
  );
}

export function BridgeLogoWithText({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const textColor = variant === "dark" ? "text-slate-800 dark:text-slate-200" : "text-white";
  
  return (
    <div className="flex items-center gap-3">
      <BridgeIcon />
      <span className={textColor}>
        <span className="text-xl font-light tracking-tight">JT</span>
        <span className="text-xl font-black tracking-tight">BRIDGE</span>
      </span>
    </div>
  );
}
