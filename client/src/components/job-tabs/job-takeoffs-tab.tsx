import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { Plus, Ruler, FileText, Upload } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";
import { TakeoffDrawer } from "@/components/job-workflows/takeoff-drawer";
import { TakeoffDetailSheet } from "./TakeoffDetailSheet";
import { EmbeddedTakeoffViewer } from "./EmbeddedTakeoffViewer";

interface JobTakeoffsTabProps {
  jobId: string;
  job: JobtreadJob;
}

type ViewMode = "list" | "viewer";

export default function JobTakeoffsTab({ jobId, job }: JobTakeoffsTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedTakeoffId, setSelectedTakeoffId] = useState<number | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [viewerTakeoffId, setViewerTakeoffId] = useState<number | null>(null);
  
  const { data: takeoffs, isLoading } = useQuery({
    queryKey: ["/api/takeoffs", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const handleOpenFullView = (takeoffId: number) => {
    setDetailSheetOpen(false);
    setViewerTakeoffId(takeoffId);
    setViewMode("viewer");
  };

  const handleBackToList = () => {
    setViewMode("list");
    setViewerTakeoffId(null);
  };

  if (viewMode === "viewer" && viewerTakeoffId) {
    return (
      <div className="h-full overflow-hidden">
        <EmbeddedTakeoffViewer
          takeoffId={viewerTakeoffId}
          jobId={jobId}
          onBack={handleBackToList}
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Takeoffs</h2>
        <Button onClick={() => setDrawerOpen(true)} data-testid="button-new-takeoff">
          <Plus className="h-4 w-4 mr-2" />
          New Takeoff
        </Button>
      </div>

      {takeoffs?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Ruler className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Takeoffs Yet</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Upload a plan and start measuring to create takeoffs for this job.
            </p>
            <Button variant="outline" onClick={() => setDrawerOpen(true)} data-testid="button-upload-plan">
              <Upload className="h-4 w-4 mr-2" />
              Upload Plan
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {takeoffs?.map((takeoff: { id: number; name: string; createdAt: string }) => (
            <Card 
              key={takeoff.id} 
              className="hover-elevate cursor-pointer"
              onClick={() => {
                setSelectedTakeoffId(takeoff.id);
                setDetailSheetOpen(true);
              }}
              data-testid={`takeoff-card-${takeoff.id}`}
            >
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-medium">{takeoff.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Created {new Date(takeoff.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <TakeoffDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        jobId={job.id}
        jobName={job.name}
        jobtreadId={job.jobtreadId || undefined}
      />

      <TakeoffDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        takeoffId={selectedTakeoffId}
        jobId={jobId}
        onOpenFullView={handleOpenFullView}
      />
    </div>
  );
}
