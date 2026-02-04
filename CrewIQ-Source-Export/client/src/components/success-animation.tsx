import { motion, AnimatePresence } from "framer-motion";
import { Check, X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface SuccessAnimationProps {
  show: boolean;
  type?: "success" | "error" | "warning";
  message?: string;
  onComplete?: () => void;
}

export function SuccessAnimation({ 
  show, 
  type = "success",
  message,
  onComplete 
}: SuccessAnimationProps) {
  const config = {
    success: {
      icon: Check,
      bgColor: "bg-green-500",
      ringColor: "ring-green-500/20",
    },
    error: {
      icon: X,
      bgColor: "bg-red-500",
      ringColor: "ring-red-500/20",
    },
    warning: {
      icon: AlertTriangle,
      bgColor: "bg-amber-500",
      ringColor: "ring-amber-500/20",
    },
  };

  const { icon: Icon, bgColor, ringColor } = config[type];

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none"
        >
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ 
              scale: 1, 
              opacity: 1,
              transition: {
                type: "spring",
                stiffness: 400,
                damping: 15,
              }
            }}
            exit={{ 
              scale: 0.8, 
              opacity: 0,
              transition: { duration: 0.2 }
            }}
            onAnimationComplete={() => {
              setTimeout(() => onComplete?.(), 800);
            }}
            className="flex flex-col items-center gap-3"
          >
            <motion.div
              className={cn(
                "rounded-full p-4 ring-8",
                bgColor,
                ringColor
              )}
              initial={{ scale: 0.5 }}
              animate={{ 
                scale: [0.5, 1.1, 1],
                transition: {
                  times: [0, 0.6, 1],
                  duration: 0.5,
                }
              }}
            >
              <motion.div
                initial={{ scale: 0, rotate: -45 }}
                animate={{ 
                  scale: 1, 
                  rotate: 0,
                  transition: {
                    delay: 0.1,
                    type: "spring",
                    stiffness: 500,
                    damping: 15,
                  }
                }}
              >
                <Icon className="h-8 w-8 text-white" strokeWidth={3} />
              </motion.div>
            </motion.div>
            {message && (
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ 
                  opacity: 1, 
                  y: 0,
                  transition: { delay: 0.2 }
                }}
                className="text-lg font-medium text-foreground bg-background/80 backdrop-blur-sm px-4 py-2 rounded-lg"
              >
                {message}
              </motion.p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface ConfettiProps {
  show: boolean;
}

export function Confetti({ show }: ConfettiProps) {
  const particles = Array.from({ length: 50 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    delay: Math.random() * 0.5,
    duration: 1 + Math.random() * 1,
    size: 4 + Math.random() * 8,
    color: [
      "bg-primary",
      "bg-accent",
      "bg-green-500",
      "bg-blue-500",
      "bg-purple-500",
      "bg-amber-500",
    ][Math.floor(Math.random() * 6)],
  }));

  return (
    <AnimatePresence>
      {show && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {particles.map((particle) => (
            <motion.div
              key={particle.id}
              className={cn("absolute rounded-full", particle.color)}
              style={{
                left: `${particle.x}%`,
                width: particle.size,
                height: particle.size,
              }}
              initial={{ y: -20, opacity: 1, rotate: 0 }}
              animate={{
                y: window.innerHeight + 20,
                opacity: [1, 1, 0],
                rotate: 360 * (Math.random() > 0.5 ? 1 : -1),
                x: (Math.random() - 0.5) * 200,
              }}
              transition={{
                duration: particle.duration,
                delay: particle.delay,
                ease: "easeIn",
              }}
            />
          ))}
        </div>
      )}
    </AnimatePresence>
  );
}
