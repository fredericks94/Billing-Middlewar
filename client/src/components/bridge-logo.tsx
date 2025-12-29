import logoImage from "@assets/IMG_7712_1767002426543.jpeg";

import _6e83918b_4e86_4a21_a4b3_dff7ceef3062 from "@assets/6e83918b-4e86-4a21-a4b3-dff7ceef3062.png";

export function BridgeLogo({ className }: { className?: string }) {
  return (
    <img 
      src={_6e83918b_4e86_4a21_a4b3_dff7ceef3062} 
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
