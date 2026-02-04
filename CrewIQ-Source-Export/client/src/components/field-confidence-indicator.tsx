import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { AlertCircle } from "lucide-react";

interface FieldConfidenceIndicatorProps {
  confidence: number | undefined | null;
  fieldName?: string;
  showWarningHighlight?: boolean;
}

export function FieldConfidenceIndicator({ 
  confidence, 
  fieldName,
  showWarningHighlight = true 
}: FieldConfidenceIndicatorProps) {
  if (confidence === undefined || confidence === null) {
    return null;
  }

  const percentage = Math.round(confidence * 100);
  
  let colorClass = "bg-green-500";
  let label = "High confidence";
  let description = "This field was clearly readable and unambiguous";
  
  if (percentage >= 80) {
    colorClass = "bg-green-500";
    label = "High confidence";
    description = "This field was clearly readable and unambiguous";
  } else if (percentage >= 50) {
    colorClass = "bg-yellow-500";
    label = "Medium confidence";
    description = "This field may need verification - some uncertainty in extraction";
  } else {
    colorClass = "bg-red-500";
    label = "Low confidence";
    description = "This field requires review - may be incorrect or guessed";
  }

  const tooltipContent = fieldName 
    ? `${fieldName}: ${label} (${percentage}%) - ${description}`
    : `${label} (${percentage}%) - ${description}`;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span 
          className={cn(
            "inline-flex items-center ml-1.5 cursor-help",
            showWarningHighlight && percentage < 50 && "animate-pulse"
          )}
          data-testid={`confidence-indicator-${percentage}`}
        >
          {percentage < 50 ? (
            <AlertCircle className="h-3 w-3 text-red-500" />
          ) : (
            <span 
              className={cn(
                "inline-block h-2 w-2 rounded-full",
                colorClass
              )} 
            />
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <p className="text-sm">{tooltipContent}</p>
      </TooltipContent>
    </Tooltip>
  );
}

interface FieldWithConfidenceProps {
  value: string | null | undefined;
  confidence: number | undefined | null;
  fieldName?: string;
  className?: string;
  placeholder?: string;
  testId?: string;
}

export function FieldWithConfidence({
  value,
  confidence,
  fieldName,
  className,
  placeholder = "N/A",
  testId,
}: FieldWithConfidenceProps) {
  const percentage = confidence !== undefined && confidence !== null 
    ? Math.round(confidence * 100) 
    : null;
  
  const hasLowConfidence = percentage !== null && percentage < 50;

  return (
    <span 
      className={cn(
        "inline-flex items-center",
        hasLowConfidence && "px-1 -mx-1 rounded bg-red-500/10 dark:bg-red-500/20",
        className
      )}
      data-testid={testId}
    >
      <span className={hasLowConfidence ? "text-red-700 dark:text-red-400" : ""}>
        {value || placeholder}
      </span>
      <FieldConfidenceIndicator 
        confidence={confidence} 
        fieldName={fieldName}
        showWarningHighlight={hasLowConfidence}
      />
    </span>
  );
}
