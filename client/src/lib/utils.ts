import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Calculate effective hourly rate including casual leave loading
 * For casual employees, the leave loading is added on top of the base rate
 * Full-time and part-time employees receive entitlements instead, so no loading is applied
 */
export function getEffectiveHourlyRate(
  baseRate: number,
  employmentType: string | null | undefined,
  leaveLoadingRate: number | null | undefined
): number {
  if (employmentType === "casual" && leaveLoadingRate && leaveLoadingRate > 0) {
    return baseRate * (1 + leaveLoadingRate / 100);
  }
  return baseRate;
}
