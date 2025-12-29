import logoImage from "@assets/b1192e65-2a10-4edb-ac98-58e2fec3ba1a_1767003772257.png";

export function BridgeLogo({ className }: { className?: string }) {
  return (
    <img 
      src={logoImage} 
      alt="JT Bridge" 
      className={`h-16 w-auto object-contain ${className || ""}`}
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
