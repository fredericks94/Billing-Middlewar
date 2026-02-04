import { AlertTriangle, AlertCircle, HelpCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface RiskFlagsProps {
  flags: string[];
  className?: string;
}

const flagConfig: Record<string, { icon: typeof AlertTriangle; color: string; label: string }> = {
  low_confidence: {
    icon: AlertCircle,
    color: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20",
    label: "Low Confidence",
  },
  missing_total: {
    icon: XCircle,
    color: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
    label: "Missing Total",
  },
  job_unmatched: {
    icon: HelpCircle,
    color: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20",
    label: "Job Unmatched",
  },
  vendor_unmatched: {
    icon: HelpCircle,
    color: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20",
    label: "Vendor Unmatched",
  },
  duplicate_invoice: {
    icon: AlertTriangle,
    color: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20",
    label: "Duplicate Invoice",
  },
  amount_mismatch: {
    icon: AlertTriangle,
    color: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
    label: "Amount Mismatch",
  },
};

export function RiskFlags({ flags, className }: RiskFlagsProps) {
  if (!flags || flags.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {flags.map((flag, index) => {
        const config = flagConfig[flag] || {
          icon: AlertTriangle,
          color: "bg-muted text-muted-foreground border-muted",
          label: flag.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
        };
        const Icon = config.icon;

        return (
          <Badge
            key={`${flag}-${index}`}
            variant="outline"
            className={cn(
              "text-xs font-medium border gap-1",
              config.color
            )}
            data-testid={`flag-${flag}`}
          >
            <Icon className="h-3 w-3" />
            {config.label}
          </Badge>
        );
      })}
    </div>
  );
}
