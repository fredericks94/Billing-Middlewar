import { useEffect, useRef, useState } from "react";
import { motion, useSpring, useTransform, useInView } from "framer-motion";

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  formatValue?: (value: number) => string;
  className?: string;
}

export function AnimatedCounter({ 
  value, 
  duration = 1.5,
  formatValue = (v) => Math.round(v).toLocaleString(),
  className = ""
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const [hasAnimated, setHasAnimated] = useState(false);

  const spring = useSpring(0, {
    stiffness: 50,
    damping: 20,
    duration: duration * 1000,
  });

  const display = useTransform(spring, (current) => formatValue(current));

  useEffect(() => {
    if (isInView && !hasAnimated) {
      spring.set(value);
      setHasAnimated(true);
    }
  }, [isInView, value, spring, hasAnimated]);

  useEffect(() => {
    if (hasAnimated) {
      spring.set(value);
    }
  }, [value, spring, hasAnimated]);

  return (
    <motion.span ref={ref} className={className}>
      {display}
    </motion.span>
  );
}

interface AnimatedCurrencyProps {
  value: number;
  currency?: string;
  className?: string;
}

export function AnimatedCurrency({ 
  value, 
  currency = "AUD",
  className = ""
}: AnimatedCurrencyProps) {
  return (
    <AnimatedCounter
      value={value}
      className={className}
      formatValue={(v) => 
        new Intl.NumberFormat('en-AU', {
          style: 'currency',
          currency,
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        }).format(v)
      }
    />
  );
}

interface AnimatedPercentageProps {
  value: number;
  className?: string;
}

export function AnimatedPercentage({ value, className = "" }: AnimatedPercentageProps) {
  return (
    <AnimatedCounter
      value={value}
      className={className}
      formatValue={(v) => `${Math.round(v)}%`}
    />
  );
}
