import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Calculator, FileSpreadsheet } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";
import { QuoteDrawer } from "@/components/job-workflows/quote-drawer";

interface JobEstimatingTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobEstimatingTab({ jobId, job }: JobEstimatingTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Estimating</h2>
        <Button onClick={() => setDrawerOpen(true)} data-testid="button-new-estimate">
          <Plus className="h-4 w-4 mr-2" />
          New Estimate
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Calculator className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">No Estimates Yet</h3>
          <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
            Create estimates using takeoff measurements and scope of work templates.
          </p>
          <Button variant="outline" onClick={() => setDrawerOpen(true)} data-testid="button-create-estimate">
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Create Estimate
          </Button>
        </CardContent>
      </Card>

      <QuoteDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        jobId={job.id}
        jobName={job.name}
        customerName={job.customerName || undefined}
      />
    </div>
  );
}
