import logoImage from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767149470705.png";

export function BridgeLogo({ className }: { className?: string }) {
  return (
    <img 
      src={logoImage} 
      alt="CrewIQ" 
      className={`h-20 w-auto object-contain ${className || ""}`}
    />
  );
}

export function BridgeLogoWithText({ variant = "dark" }: { variant?: "dark" | "light" }) {
  return (
    <img 
      src={logoImage} 
      alt="CrewIQ" 
      className="h-12 w-auto object-contain"
    />
  );
}
