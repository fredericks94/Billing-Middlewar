export function BridgeLogo({ className }: { className?: string }) {
  return (
    <div className={`flex h-8 w-8 items-center justify-center rounded bg-primary ${className || ""}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        {/* Bridge deck */}
        <path d="M2 18h20" />
        {/* Bridge arch */}
        <path d="M4 18c0-4 3.5-8 8-8s8 4 8 8" />
        {/* Bridge pillars */}
        <path d="M6 18v-3" />
        <path d="M10 18v-5" />
        <path d="M14 18v-5" />
        <path d="M18 18v-3" />
        {/* Top rail */}
        <path d="M4 14h16" />
      </svg>
    </div>
  );
}
