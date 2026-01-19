import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { FolderOpen, Image, FileText, Upload, Receipt, Download } from "lucide-react";
import type { JobtreadJob, JobFile } from "@shared/schema";
import { DocumentsDrawer } from "@/components/job-workflows/documents-drawer";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface JobFilesTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobFilesTab({ jobId, job }: JobFilesTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { toast } = useToast();

  const { data: files, isLoading } = useQuery<JobFile[]>({
    queryKey: ["/api/jobs", jobId, "files"],
  });

  const handleDrawerClose = (open: boolean) => {
    setDrawerOpen(open);
    if (!open) {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "files"] });
    }
  };

  const handleDownload = async (file: JobFile) => {
    try {
      const res = await fetch(`/api/job-files/${file.id}/download`);
      if (!res.ok) throw new Error("Failed to get download URL");
      const data = await res.json();
      window.open(data.url, '_blank');
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Could not download the file.",
        variant: "destructive",
      });
    }
  };

  const allFiles = files || [];
  const photoFiles = allFiles.filter(f => f.category === 'photos' || (f.mimeType && f.mimeType.startsWith('image/')));
  const planFiles = allFiles.filter(f => f.category === 'plans');
  const billFiles = allFiles.filter(f => f.category === 'bills');

  const FileCard = ({ file }: { file: JobFile }) => (
    <Card className="premium-card hover-elevate transition-all" data-testid={`file-card-${file.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2 bg-primary/10 dark:bg-primary/20 rounded-md shrink-0">
              {file.mimeType?.startsWith('image/') ? (
                <Image className="h-5 w-5 text-primary" />
              ) : file.category === 'bills' ? (
                <Receipt className="h-5 w-5 text-primary" />
              ) : (
                <FileText className="h-5 w-5 text-primary" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium truncate" title={file.filename}>{file.filename}</p>
              <p className="text-xs text-muted-foreground">
                {file.category && <span className="capitalize">{file.category}</span>}
              </p>
            </div>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => handleDownload(file)}
            data-testid={`button-download-file-${file.id}`}
          >
            <Download className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const EmptyState = ({ icon: Icon, title, description }: { icon: React.ElementType, title: string, description: string }) => (
    <Card className="premium-card">
      <CardContent className="flex flex-col items-center justify-center py-12">
        <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
          <Icon className="h-12 w-12 text-primary" />
        </div>
        <h3 className="text-lg font-medium mb-2">{title}</h3>
        <p className="text-sm text-muted-foreground text-center max-w-md">
          {description}
        </p>
      </CardContent>
    </Card>
  );

  const FileGrid = ({ files, emptyIcon, emptyTitle, emptyDescription }: { 
    files: JobFile[], 
    emptyIcon: React.ElementType, 
    emptyTitle: string, 
    emptyDescription: string 
  }) => {
    if (isLoading) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      );
    }
    
    if (files.length === 0) {
      return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />;
    }
    
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {files.map(file => (
          <FileCard key={file.id} file={file} />
        ))}
      </div>
    );
  };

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
            All Files {allFiles.length > 0 && `(${allFiles.length})`}
          </TabsTrigger>
          <TabsTrigger value="photos" data-testid="tab-files-photos" className="hover-glow data-[state=active]:neon-glow-sm">
            <Image className="h-4 w-4 mr-2" />
            Photos {photoFiles.length > 0 && `(${photoFiles.length})`}
          </TabsTrigger>
          <TabsTrigger value="plans" data-testid="tab-files-plans" className="hover-glow data-[state=active]:neon-glow-sm">
            <FileText className="h-4 w-4 mr-2" />
            Plans {planFiles.length > 0 && `(${planFiles.length})`}
          </TabsTrigger>
          <TabsTrigger value="bills" data-testid="tab-files-bills" className="hover-glow data-[state=active]:neon-glow-sm">
            <Receipt className="h-4 w-4 mr-2" />
            Bills {billFiles.length > 0 && `(${billFiles.length})`}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          <FileGrid 
            files={allFiles} 
            emptyIcon={FolderOpen} 
            emptyTitle="No Files" 
            emptyDescription="Upload photos, plans, and documents for this job." 
          />
        </TabsContent>

        <TabsContent value="photos" className="mt-4">
          <FileGrid 
            files={photoFiles} 
            emptyIcon={Image} 
            emptyTitle="No Photos" 
            emptyDescription="Job photos will appear here." 
          />
        </TabsContent>

        <TabsContent value="plans" className="mt-4">
          <FileGrid 
            files={planFiles} 
            emptyIcon={FileText} 
            emptyTitle="No Plans" 
            emptyDescription="Upload plans to create takeoffs." 
          />
        </TabsContent>

        <TabsContent value="bills" className="mt-4">
          <FileGrid 
            files={billFiles} 
            emptyIcon={Receipt} 
            emptyTitle="No Bills" 
            emptyDescription="Approved vendor bills will appear here automatically." 
          />
        </TabsContent>
      </Tabs>

      <DocumentsDrawer
        open={drawerOpen}
        onOpenChange={handleDrawerClose}
        jobId={jobId}
        jobName={job.name}
      />
    </div>
  );
}
