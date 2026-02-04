import { Variants } from "framer-motion";

export const fadeIn: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

export const fadeInUp: Variants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
};

export const fadeInDown: Variants = {
  initial: { opacity: 0, y: -20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 10 },
};

export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
};

export const slideInLeft: Variants = {
  initial: { opacity: 0, x: -30 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -30 },
};

export const slideInRight: Variants = {
  initial: { opacity: 0, x: 30 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 30 },
};

export const staggerContainer: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

export const staggerContainerFast: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.03,
      delayChildren: 0.05,
    },
  },
};

export const cardVariant: Variants = {
  initial: { opacity: 0, y: 20, scale: 0.98 },
  animate: { 
    opacity: 1, 
    y: 0, 
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 24,
    }
  },
  exit: { opacity: 0, y: -10, scale: 0.98 },
};

export const listItemVariant: Variants = {
  initial: { opacity: 0, x: -10 },
  animate: { 
    opacity: 1, 
    x: 0,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 25,
    }
  },
  exit: { opacity: 0, x: 10 },
};

export const pulseGlow: Variants = {
  initial: { boxShadow: "0 0 0 0 rgba(226, 107, 60, 0)" },
  animate: {
    boxShadow: [
      "0 0 0 0 rgba(226, 107, 60, 0.4)",
      "0 0 0 10px rgba(226, 107, 60, 0)",
    ],
    transition: {
      duration: 1.5,
      repeat: Infinity,
    },
  },
};

export const checkmarkPath: Variants = {
  initial: { pathLength: 0 },
  animate: { 
    pathLength: 1,
    transition: {
      duration: 0.4,
      ease: "easeOut",
    }
  },
};

export const successPop: Variants = {
  initial: { scale: 0, opacity: 0 },
  animate: { 
    scale: 1, 
    opacity: 1,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 15,
    }
  },
};

export const tabContentVariant: Variants = {
  initial: { opacity: 0, x: 10 },
  animate: { 
    opacity: 1, 
    x: 0,
    transition: {
      duration: 0.2,
      ease: "easeOut",
    }
  },
  exit: { 
    opacity: 0, 
    x: -10,
    transition: {
      duration: 0.15,
    }
  },
};

export const counterSpring = {
  type: "spring" as const,
  stiffness: 100,
  damping: 30,
};

export const smoothSpring = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
};

export const snappySpring = {
  type: "spring" as const,
  stiffness: 500,
  damping: 30,
};
