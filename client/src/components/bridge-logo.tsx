import logoImage from "@assets/4c53e835-5bd4-440c-8391-d5cc688b92b8_1767146594063.png";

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
