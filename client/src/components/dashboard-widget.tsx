import { type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardWidgetProps {
  title: string;
  children: ReactNode;
  className?: string;
  onGridClick?: () => void;
}

export function DashboardWidget({ 
  title, 
  children, 
  className,
  onGridClick 
}: DashboardWidgetProps) {
  return (
    <Card className={cn("border shadow-premium", className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
        <CardTitle 
          className="text-xs font-semibold uppercase tracking-wider text-primary"
          data-testid={`widget-title-${title.toLowerCase().replace(/\s+/g, '-')}`}
        >
          {title}
        </CardTitle>
        <Button 
          variant="ghost" 
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={onGridClick}
          data-testid={`widget-grid-${title.toLowerCase().replace(/\s+/g, '-')}`}
        >
          <LayoutGrid className="h-4 w-4 text-muted-foreground" />
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {children}
      </CardContent>
    </Card>
  );
}
