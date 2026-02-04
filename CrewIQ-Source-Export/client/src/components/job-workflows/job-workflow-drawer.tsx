import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X, Upload, Plus, Calculator, Package, ClipboardList, DollarSign } from "lucide-react";

interface JobWorkflowDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobName: string;
  workflowType: "takeoff" | "quote" | "budget" | "purchase-order" | "work-order";
}

const workflowConfig = {
  takeoff: {
    title: "Digital Takeoffs",
    description: "Upload and measure plans for this job",
    icon: Upload,
    placeholder: "Upload PDF plans to start measuring. Scale calibration, length, area, and count tools will be available.",
  },
  quote: {
    title: "Create Quote",
    description: "Build an estimate for this job",
    icon: Calculator,
    placeholder: "Quote builder with materials, labor, markup, and assemblies. Link to takeoff measurements for automated calculations.",
  },
  budget: {
    title: "Job Budget",
    description: "Set and track the budget for this job",
    icon: DollarSign,
    placeholder: "Budget baseline with cost codes, planned vs actual tracking, and margin protection.",
  },
  "purchase-order": {
    title: "Create Purchase Order",
    description: "Order materials for this job",
    icon: Package,
    placeholder: "Create PO with line items linked to budget codes. Generate PDF and send to vendor.",
  },
  "work-order": {
    title: "Create Work Order",
    description: "Assign work to a subcontractor",
    icon: ClipboardList,
    placeholder: "Define scope of work, assign vendor, set dates, and track completion.",
  },
};

export function JobWorkflowDrawer({ open, onOpenChange, jobId, jobName, workflowType }: JobWorkflowDrawerProps) {
  const config = workflowConfig[workflowType];
  const Icon = config.icon;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle data-testid={`drawer-title-${workflowType}`}>
                  {config.title}
                </SheetTitle>
                <SheetDescription className="mt-0.5">
                  {jobName}
                </SheetDescription>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} data-testid="button-close-drawer">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="p-6">
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Icon className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Coming Soon</h3>
              <p className="text-sm text-muted-foreground max-w-md">
                {config.placeholder}
              </p>
              <p className="text-xs text-muted-foreground mt-4">
                Job ID: {jobId}
              </p>
            </div>
          </div>
        </ScrollArea>

        <div className="p-4 border-t shrink-0">
          <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)} data-testid="button-close">
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
