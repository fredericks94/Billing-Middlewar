import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

interface FocusModeContextType {
  isFocusMode: boolean;
  dimLevel: number;
  toggleFocusMode: () => void;
  setDimLevel: (level: number) => void;
}

const FocusModeContext = createContext<FocusModeContextType | undefined>(undefined);

export function FocusModeProvider({ children }: { children: ReactNode }) {
  const [isFocusMode, setIsFocusMode] = useState(() => {
    const saved = localStorage.getItem("crewiq-focus-mode");
    return saved === "true";
  });
  
  const [dimLevel, setDimLevel] = useState(() => {
    const saved = localStorage.getItem("crewiq-dim-level");
    return saved ? parseInt(saved, 10) : 30;
  });

  useEffect(() => {
    localStorage.setItem("crewiq-focus-mode", String(isFocusMode));
  }, [isFocusMode]);

  useEffect(() => {
    localStorage.setItem("crewiq-dim-level", String(dimLevel));
  }, [dimLevel]);

  const toggleFocusMode = () => setIsFocusMode((prev) => !prev);

  return (
    <FocusModeContext.Provider value={{ isFocusMode, dimLevel, toggleFocusMode, setDimLevel }}>
      {children}
      {isFocusMode && (
        <div 
          className="fixed inset-0 pointer-events-none z-[9999] transition-opacity duration-500"
          style={{ 
            backgroundColor: `rgba(0, 0, 0, ${dimLevel / 100})`,
          }}
          data-testid="focus-mode-overlay"
        />
      )}
    </FocusModeContext.Provider>
  );
}

export function useFocusMode() {
  const context = useContext(FocusModeContext);
  if (!context) {
    throw new Error("useFocusMode must be used within a FocusModeProvider");
  }
  return context;
}
