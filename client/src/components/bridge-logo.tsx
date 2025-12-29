import logoImage from "@assets/IMG_7710_1766982895554.jpeg";

export function BridgeLogo({ className }: { className?: string }) {
  return (
    <img 
      src={logoImage} 
      alt="JT Bridge" 
      className={`h-12 w-auto object-contain ${className || ""}`}
    />
  );
}

export function BridgeLogoWithText({ variant = "dark" }: { variant?: "dark" | "light" }) {
  return (
    <img 
      src={logoImage} 
      alt="JT Bridge" 
      className="h-12 w-auto object-contain"
    />
  );
}
