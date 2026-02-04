import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ConfidenceBadgeProps {
  confidence: number;
  showLabel?: boolean;
  size?: "sm" | "default";
}

export function ConfidenceBadge({ confidence, showLabel = true, size = "default" }: ConfidenceBadgeProps) {
  const percentage = Math.round(confidence * 100);
  
  let variant: "default" | "secondary" | "destructive" | "outline" = "default";
  let label = "High";
  let bgClass = "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20";
  
  if (percentage >= 80) {
    variant = "default";
    label = "High";
    bgClass = "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20";
  } else if (percentage >= 60) {
    variant = "secondary";
    label = "Medium";
    bgClass = "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20";
  } else {
    variant = "destructive";
    label = "Low";
    bgClass = "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20";
  }

  return (
    <Badge 
      variant="outline"
      className={cn(
        "font-mono font-semibold border",
        bgClass,
        size === "sm" ? "text-xs px-2 py-0.5" : "text-sm px-3 py-1"
      )}
      data-testid={`badge-confidence-${percentage}`}
    >
      {percentage}%{showLabel && <span className="ml-1 font-normal">{label}</span>}
    </Badge>
  );
}
