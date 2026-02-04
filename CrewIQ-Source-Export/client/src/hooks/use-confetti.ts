import { useCallback } from "react";
import { fireConfetti, fireSuccessConfetti, fireCelebration } from "@/lib/confetti";

export function useConfetti() {
  const fire = useCallback((options?: Parameters<typeof fireConfetti>[0]) => {
    fireConfetti(options);
  }, []);

  const success = useCallback(() => {
    fireSuccessConfetti();
  }, []);

  const celebrate = useCallback(() => {
    fireCelebration();
  }, []);

  return { fire, success, celebrate };
}
