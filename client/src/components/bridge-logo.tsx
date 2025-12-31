import logoImage from "@assets/generated_images/crewiq_brain_logo_emerald_navy.png";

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
