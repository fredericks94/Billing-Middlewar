import { useState, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  Upload, 
  FileSpreadsheet, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Loader2, 
  ChevronDown, 
  ChevronRight,
  Trash2,
  Eye,
  FileCheck,
  AlertCircle,
  Brain,
  ArrowLeft,
  Download,
  RefreshCw,
  DollarSign,
  Calculator,
  FileText,
  Briefcase,
  Users,
  Building2,
  ClipboardList
} from "lucide-react";
import type { ImportBatch, ImportItem } from "@shared/schema";
import { ImportWizard, type ImportWizardProps } from "@/components/import-wizard";
import { useViewAsRole } from "@/contexts/view-as-role-context";

type BatchWithGroups = ImportBatch & {
  groups: Record<string, { count: number; status: string; dataType: string }>;
  itemCount: number;
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20",
  analyzing: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
  ready_for_review: "bg-primary/10 text-primary border-primary/20",
  importing: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
  completed: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20",
  failed: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
  approved: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20",
  rejected: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
  imported: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20",
};

const statusLabels: Record<string, string> = {
  pending: "Pending",
  analyzing: "Analyzing...",
  ready_for_review: "Ready for Review",
  importing: "Importing...",
  completed: "Completed",
  failed: "Failed",
  approved: "Approved",
  rejected: "Rejected",
  imported: "Imported",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={`gap-1.5 ${statusColors[status] || ""}`}>
      {status === "analyzing" || status === "importing" ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : status === "completed" || status === "approved" || status === "imported" ? (
        <CheckCircle2 className="h-3 w-3" />
      ) : status === "failed" || status === "rejected" ? (
        <XCircle className="h-3 w-3" />
      ) : status === "ready_for_review" ? (
        <Eye className="h-3 w-3" />
      ) : (
        <Clock className="h-3 w-3" />
      )}
      {statusLabels[status] || status}
    </Badge>
  );
}

function UploadSection({ onUploadComplete }: { onUploadComplete: () => void }) {
  const { toast } = useToast();
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleUpload = async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      toast({
        title: "Invalid file type",
        description: "Please upload a CSV file",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", file.name.replace(/\.[^/.]+$/, ""));

      setUploadProgress(30);

      const response = await fetch("/api/import-batches/upload", {
        method: "POST",
        body: formData,
      });

      setUploadProgress(60);

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Upload failed");
      }

      const result = await response.json();
      setUploadProgress(100);

      toast({
        title: "Upload successful",
        description: `Uploaded ${result.recordCount} records from ${file.name}`,
      });

      onUploadComplete();
    } catch (error) {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload file",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
  };

  return (
    <Card className="glass-panel">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Upload className="h-5 w-5 text-primary" />
          Upload Data File
        </CardTitle>
        <CardDescription>
          Upload a CSV file to import data from external systems
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            isDragging
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/50"
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {isUploading ? (
            <div className="space-y-4">
              <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary" />
              <p className="text-sm text-muted-foreground">Uploading...</p>
              <Progress value={uploadProgress} className="w-64 mx-auto" />
            </div>
          ) : (
            <>
              <FileSpreadsheet className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mb-2">
                Drag and drop your CSV file here, or
              </p>
              <label>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleFileInput}
                  data-testid="input-file-upload"
                />
                <Button variant="outline" asChild className="cursor-pointer">
                  <span data-testid="button-browse-files">Browse Files</span>
                </Button>
              </label>
              <p className="text-xs text-muted-foreground mt-3">
                Supported format: .csv
              </p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function BatchesListView({ onSelectBatch }: { onSelectBatch: (id: number) => void }) {
  const { toast } = useToast();

  const { data: batches, isLoading, refetch } = useQuery<ImportBatch[]>({
    queryKey: ["/api/import-batches"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/import-batches/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      toast({ title: "Batch deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete batch", variant: "destructive" });
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/import-batches/${id}/analyze`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      toast({ title: "Analysis complete", description: "Records have been classified" });
    },
    onError: (error) => {
      toast({ 
        title: "Analysis failed", 
        description: error instanceof Error ? error.message : "Failed to analyze batch",
        variant: "destructive" 
      });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-16 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!batches?.length) {
    return (
      <Card className="glass-panel">
        <CardContent className="p-8 text-center">
          <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">No import batches yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Upload a CSV file to get started
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Import Batches</h2>
        <Button variant="ghost" size="sm" onClick={() => refetch()} data-testid="button-refresh-batches">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
      {batches.map((batch) => (
        <Card key={batch.id} className="hover-elevate overflow-visible">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium truncate">{batch.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {batch.totalRecords} records • {new Date(batch.createdAt!).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge status={batch.status} />
                {batch.status === "pending" && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => analyzeMutation.mutate(batch.id)}
                    disabled={analyzeMutation.isPending}
                    data-testid={`button-analyze-${batch.id}`}
                  >
                    {analyzeMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1" />
                    ) : (
                      <Brain className="h-4 w-4 mr-1" />
                    )}
                    Analyze
                  </Button>
                )}
                {batch.status === "ready_for_review" && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => onSelectBatch(batch.id)}
                    data-testid={`button-review-${batch.id}`}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    Review
                  </Button>
                )}
                {batch.status === "completed" && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => onSelectBatch(batch.id)}
                    data-testid={`button-view-${batch.id}`}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    View
                  </Button>
                )}
                <Dialog>
                  <DialogTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      data-testid={`button-delete-${batch.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Delete Import Batch</DialogTitle>
                      <DialogDescription>
                        Are you sure you want to delete "{batch.name}"? This action cannot be undone.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button 
                        variant="destructive"
                        onClick={() => deleteMutation.mutate(batch.id)}
                        disabled={deleteMutation.isPending}
                        data-testid="button-confirm-delete"
                      >
                        {deleteMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-1" />
                        ) : null}
                        Delete
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function GroupPreview({ batchId, groupName, count }: { batchId: number; groupName: string; count: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  const { data: items, isLoading } = useQuery<ImportItem[]>({
    queryKey: ["/api/import-batches", batchId, "items", groupName],
    queryFn: async () => {
      const response = await fetch(`/api/import-batches/${batchId}/items?group=${encodeURIComponent(groupName)}`);
      if (!response.ok) throw new Error("Failed to fetch items");
      return response.json();
    },
    enabled: isOpen,
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/import-batches/${batchId}/groups/${encodeURIComponent(groupName)}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batchId] });
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batchId, "items"] });
      toast({ title: `Group "${groupName}" approved` });
    },
    onError: () => {
      toast({ title: "Failed to approve group", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/import-batches/${batchId}/groups/${encodeURIComponent(groupName)}/reject`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batchId] });
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batchId, "items"] });
      toast({ title: `Group "${groupName}" rejected` });
    },
    onError: () => {
      toast({ title: "Failed to reject group", variant: "destructive" });
    },
  });

  const firstItem = items?.[0];
  const sampleData = firstItem?.rawData as Record<string, string> | null;
  const dataType = firstItem?.dataType || "unknown";
  const groupStatus = items?.[0]?.status || "pending";
  
  // Prioritized columns based on data type - show the most important fields first
  const prioritizedColumns: Record<string, string[]> = {
    job: ['Job Number', 'Account Name', 'Location Address', 'Budget Cost', 'Actual Cost', 'Custom Field: Status', 'Custom Field: Job Type'],
    customer: ['Name', 'Company', 'Email', 'Phone', 'Address'],
    vendor: ['Name', 'Company', 'Email', 'Phone', 'Type'],
    document: ['Number', 'Type', 'Date', 'Total', 'Status'],
    contact: ['Name', 'Email', 'Phone', 'Company', 'Role'],
  };
  
  // Get ALL columns to display - prioritize known important columns first, then add remaining
  const getDisplayColumns = (): string[] => {
    if (!sampleData) return [];
    const allColumns = Object.keys(sampleData);
    const priority = prioritizedColumns[dataType] || [];
    
    // Find matching columns (case-insensitive, partial match)
    const matchedPriority: string[] = [];
    for (const pCol of priority) {
      const found = allColumns.find(c => 
        c.toLowerCase() === pCol.toLowerCase() || 
        c.toLowerCase().includes(pCol.toLowerCase().split(' ')[0])
      );
      if (found && !matchedPriority.includes(found)) {
        matchedPriority.push(found);
      }
    }
    
    // Add ALL remaining columns - no limit
    const remaining = allColumns.filter(c => !matchedPriority.includes(c));
    return [...matchedPriority, ...remaining];
  };
  
  const columns = getDisplayColumns();

  return (
    <Card className="glass-panel overflow-visible">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer py-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                <CardTitle className="text-base">{groupName}</CardTitle>
                <Badge variant="secondary" className="ml-2">
                  {count} records
                </Badge>
                {groupStatus !== "pending" && <StatusBadge status={groupStatus} />}
              </div>
              <div className="flex items-center gap-2">
                {groupStatus === "pending" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        approveMutation.mutate();
                      }}
                      disabled={approveMutation.isPending}
                      data-testid={`button-approve-${groupName}`}
                    >
                      {approveMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 mr-1 text-green-500" />
                      )}
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        rejectMutation.mutate();
                      }}
                      disabled={rejectMutation.isPending}
                      data-testid={`button-reject-${groupName}`}
                    >
                      {rejectMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <XCircle className="h-4 w-4 mr-1 text-red-500" />
                      )}
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0">
            {isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : items && items.length > 0 ? (
              <div className="border rounded-md">
                <div className="overflow-x-auto">
                  <Table className="min-w-max">
                    <TableHeader>
                      <TableRow>
                        {columns.map((col) => (
                          <TableHead key={col} className="text-xs font-medium whitespace-nowrap px-3 min-w-[120px]">
                            {col}
                          </TableHead>
                        ))}
                        <TableHead className="text-xs font-medium whitespace-nowrap px-3 sticky right-0 bg-background">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.slice(0, 5).map((item) => {
                        const data = item.rawData as Record<string, string>;
                        return (
                          <TableRow key={item.id}>
                            {columns.map((col) => (
                              <TableCell key={col} className="text-sm px-3 whitespace-nowrap max-w-[250px] overflow-hidden text-ellipsis" title={data[col] || ""}>
                                {data[col] || "-"}
                              </TableCell>
                            ))}
                            <TableCell className="sticky right-0 bg-background">
                              <StatusBadge status={item.status} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
                {items.length > 5 && (
                  <div className="p-3 text-center border-t bg-primary/5">
                    <Badge variant="secondary" className="text-sm">
                      +{items.length - 5} more records
                    </Badge>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No items in this group</p>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

function BatchReviewView({ batchId, onBack }: { batchId: number; onBack: () => void }) {
  const { toast } = useToast();

  const { data: batch, isLoading, refetch } = useQuery<BatchWithGroups>({
    queryKey: ["/api/import-batches", batchId],
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/import-batches/${batchId}/import`);
      return response.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batchId] });
      toast({ 
        title: "Import complete", 
        description: `Successfully imported ${result.imported} of ${result.total} records` 
      });
    },
    onError: (error) => {
      toast({ 
        title: "Import failed", 
        description: error instanceof Error ? error.message : "Failed to import records",
        variant: "destructive" 
      });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!batch) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Not Found</AlertTitle>
        <AlertDescription>Batch not found</AlertDescription>
      </Alert>
    );
  }

  const groups = Object.entries(batch.groups || {});
  const approvedCount = groups.filter(([_, g]) => g.status === "approved").length;
  const totalGroups = groups.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack} data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold">{batch.name}</h2>
            <p className="text-sm text-muted-foreground">
              {batch.totalRecords} records • {groups.length} groups detected
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={batch.status} />
          <Button variant="ghost" size="sm" onClick={() => refetch()} data-testid="button-refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {batch.status === "ready_for_review" && approvedCount > 0 && (
        <Alert>
          <FileCheck className="h-4 w-4" />
          <AlertTitle>Ready to Import</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4 flex-wrap">
            <span>{approvedCount} of {totalGroups} groups approved</span>
            <Button 
              onClick={() => importMutation.mutate()}
              disabled={importMutation.isPending}
              className="neon-glow"
              data-testid="button-import-all"
            >
              {importMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              Import Approved Records
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {batch.status === "completed" && batch.importedRecords === 0 && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertCircle className="h-4 w-4 text-amber-500" />
          <AlertTitle>Import Failed - Retry Available</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4 flex-wrap">
            <span>Some records failed to import. Click retry to attempt import again.</span>
            <Button 
              onClick={() => importMutation.mutate()}
              disabled={importMutation.isPending}
              className="neon-glow"
              data-testid="button-retry-import"
            >
              {importMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Retry Import
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {batch.status === "completed" && (batch.importedRecords ?? 0) > 0 && (
        <Alert className="border-green-500/30 bg-green-500/5">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <AlertTitle>Import Complete</AlertTitle>
          <AlertDescription>
            Successfully imported {batch.importedRecords} of {batch.totalRecords} records
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-medium">Data Groups</h3>
        {groups.map(([groupName, groupInfo]) => (
          <GroupPreview
            key={groupName}
            batchId={batchId}
            groupName={groupName}
            count={groupInfo.count}
          />
        ))}
      </div>
    </div>
  );
}

// Import type selector cards
const IMPORT_TYPES: {
  key: ImportWizardProps["entityType"];
  label: string;
  description: string;
  icon: typeof DollarSign;
  category: "data" | "financial";
}[] = [
  { key: "jobs", label: "Jobs", description: "Import job/project records", icon: Briefcase, category: "data" },
  { key: "customers", label: "Customers", description: "Import customer contacts", icon: Users, category: "data" },
  { key: "vendors", label: "Vendors", description: "Import vendor/supplier records", icon: Building2, category: "data" },
  { key: "employees", label: "Employees", description: "Import employee records", icon: Users, category: "data" },
  { key: "timesheets", label: "Timesheets", description: "Import timesheet entries", icon: ClipboardList, category: "data" },
  { key: "budgets", label: "Budget Items", description: "Import budget line items (requires Job Name/Number)", icon: Calculator, category: "financial" },
  { key: "quotes", label: "Quote Line Items", description: "Import quote/estimate line items (requires Job Name/Number)", icon: FileText, category: "financial" },
];

export default function DataImportPage() {
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [importWizardType, setImportWizardType] = useState<ImportWizardProps["entityType"] | null>(null);
  const { viewAsRole } = useViewAsRole();
  const { toast } = useToast();
  
  // Only admin/director can import financial data
  const canImportFinancial = viewAsRole === "admin" || viewAsRole === "director";

  const handleUploadComplete = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
  };

  const handleImportClick = (type: ImportWizardProps["entityType"]) => {
    const importType = IMPORT_TYPES.find(t => t.key === type);
    if (importType?.category === "financial" && !canImportFinancial) {
      toast({
        title: "Access Denied",
        description: "Only administrators and directors can import financial data.",
        variant: "destructive",
      });
      return;
    }
    setImportWizardType(type);
  };

  const dataTypes = IMPORT_TYPES.filter(t => t.category === "data");
  const financialTypes = IMPORT_TYPES.filter(t => t.category === "financial");

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-4 py-3">
        <h1 className="text-xl font-semibold">AI Data Import</h1>
        <p className="text-muted-foreground text-sm">
          Import and migrate data from CSV files or other systems
        </p>
      </div>

      <div className="flex-1 overflow-auto p-4 md:p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {selectedBatchId ? (
            <BatchReviewView 
              batchId={selectedBatchId} 
              onBack={() => setSelectedBatchId(null)} 
            />
          ) : (
            <>
              {/* Quick Import Section */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Brain className="h-5 w-5 text-primary" />
                    AI-Powered Import
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Upload a CSV and our AI will automatically map columns to the correct fields
                  </p>
                </div>
                
                {/* Data Import Cards */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                  {dataTypes.map((type) => (
                    <Card 
                      key={type.key}
                      className="cursor-pointer hover-elevate transition-all"
                      onClick={() => handleImportClick(type.key)}
                      data-testid={`import-card-${type.key}`}
                    >
                      <CardContent className="p-4 text-center">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-2">
                          <type.icon className="h-5 w-5 text-primary" />
                        </div>
                        <p className="font-medium text-sm">{type.label}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Financial Import Section */}
                <div className="mt-6 pt-6 border-t">
                  <h3 className="text-md font-semibold flex items-center gap-2 mb-3">
                    <DollarSign className="h-4 w-4 text-green-600" />
                    Financial Data Import
                    {!canImportFinancial && (
                      <Badge variant="outline" className="text-xs">Directors Only</Badge>
                    )}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Import budget items and quotes from your previous system. Your CSV must include Job Name or Job Number for matching.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {financialTypes.map((type) => (
                      <Card 
                        key={type.key}
                        className={`cursor-pointer transition-all ${canImportFinancial ? "hover-elevate" : "opacity-50"}`}
                        onClick={() => handleImportClick(type.key)}
                        data-testid={`import-card-${type.key}`}
                      >
                        <CardContent className="p-4 flex items-center gap-3">
                          <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
                            <type.icon className="h-5 w-5 text-green-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm">{type.label}</p>
                            <p className="text-xs text-muted-foreground truncate">{type.description}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border-t pt-6">
                <UploadSection onUploadComplete={handleUploadComplete} />
              </div>
              <BatchesListView onSelectBatch={setSelectedBatchId} />
            </>
          )}
        </div>
      </div>

      {/* Import Wizard Modal */}
      {importWizardType && (
        <ImportWizard
          entityType={importWizardType}
          onClose={() => setImportWizardType(null)}
          onSuccess={() => {
            setImportWizardType(null);
            queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
            toast({
              title: "Import Complete",
              description: "Your data has been imported successfully.",
            });
          }}
        />
      )}
    </div>
  );
}
