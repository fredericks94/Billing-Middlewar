import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, FolderOpen, Image, FileText, Upload, Receipt } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";
import { DocumentsDrawer } from "@/components/job-workflows/documents-drawer";

interface JobFilesTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobFilesTab({ jobId, job }: JobFilesTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">Files</h2>
        <Button className="neon-glow" onClick={() => setDrawerOpen(true)} data-testid="button-upload-file">
          <Upload className="h-4 w-4 mr-2" />
          Upload
        </Button>
      </div>

      <Tabs defaultValue="all">
        <TabsList className="glass-card">
          <TabsTrigger value="all" data-testid="tab-files-all" className="hover-glow data-[state=active]:neon-glow-sm">
            <FolderOpen className="h-4 w-4 mr-2" />
            All Files
          </TabsTrigger>
          <TabsTrigger value="photos" data-testid="tab-files-photos" className="hover-glow data-[state=active]:neon-glow-sm">
            <Image className="h-4 w-4 mr-2" />
            Photos
          </TabsTrigger>
          <TabsTrigger value="plans" data-testid="tab-files-plans" className="hover-glow data-[state=active]:neon-glow-sm">
            <FileText className="h-4 w-4 mr-2" />
            Plans
          </TabsTrigger>
          <TabsTrigger value="bills" data-testid="tab-files-bills" className="hover-glow data-[state=active]:neon-glow-sm">
            <Receipt className="h-4 w-4 mr-2" />
            Bills
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          <Card className="premium-card">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
                <FolderOpen className="h-12 w-12 text-primary" />
              </div>
              <h3 className="text-lg font-medium mb-2">No Files</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Upload photos, plans, and documents for this job.
              </p>
              <Button className="neon-glow" onClick={() => setDrawerOpen(true)} data-testid="button-upload-files">
                <Upload className="h-4 w-4 mr-2" />
                Upload Files
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="photos" className="mt-4">
          <Card className="premium-card">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
                <Image className="h-12 w-12 text-primary" />
              </div>
              <h3 className="text-lg font-medium mb-2">No Photos</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md">
                Job photos will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plans" className="mt-4">
          <Card className="premium-card">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
                <FileText className="h-12 w-12 text-primary" />
              </div>
              <h3 className="text-lg font-medium mb-2">No Plans</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md">
                Upload plans to create takeoffs.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bills" className="mt-4">
          <Card className="premium-card">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
                <Receipt className="h-12 w-12 text-primary" />
              </div>
              <h3 className="text-lg font-medium mb-2">No Bills</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md">
                Approved vendor bills will appear here automatically.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <DocumentsDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        jobId={jobId}
        jobName={job.name}
      />
    </div>
  );
}
