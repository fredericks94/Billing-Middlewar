import { useState, useMemo, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  X, 
  FileText, 
  FolderOpen, 
  Plus, 
  Trash2, 
  Download,
  Upload,
  Image,
  FileIcon,
  File,
  Eye,
  Loader2,
  Camera,
  ClipboardList,
  Shield
} from "lucide-react";
import type { JobFile } from "@shared/schema";

interface DocumentsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobName: string;
}

const CATEGORIES = [
  { value: "all", label: "All Files", icon: FolderOpen },
  { value: "plans", label: "Plans", icon: FileText },
  { value: "photos", label: "Photos", icon: Camera },
  { value: "documents", label: "Documents", icon: ClipboardList },
  { value: "bills", label: "Bills", icon: FileText },
  { value: "compliance", label: "Compliance", icon: Shield },
];

const VISIBILITY_OPTIONS = [
  { value: "internal", label: "Internal Only" },
  { value: "client", label: "Visible to Client" },
  { value: "vendor", label: "Visible to Vendor" },
];

function getFileIcon(mimeType: string | null | undefined) {
  if (!mimeType) return File;
  if (mimeType.startsWith("image/")) return Image;
  if (mimeType.includes("pdf")) return FileText;
  return FileIcon;
}

function formatFileSize(bytes: number | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

export function DocumentsDrawer({ open, onOpenChange, jobId, jobName }: DocumentsDrawerProps) {
  const { toast } = useToast();
  const [activeCategory, setActiveCategory] = useState("all");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState("documents");
  const [uploadVisibility, setUploadVisibility] = useState("internal");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: files = [], isLoading } = useQuery<JobFile[]>({
    queryKey: ["/api/jobs", jobId, "files"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/files`);
      if (!res.ok) throw new Error("Failed to fetch files");
      return res.json();
    },
    enabled: open,
  });

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/files`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(error.error || "Upload failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "files"] });
      setUploadDialogOpen(false);
      setSelectedFile(null);
      setUploadCategory("documents");
      setUploadVisibility("internal");
      toast({ title: "File uploaded", description: "Document has been added to the job." });
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (fileId: number) => {
      return apiRequest("DELETE", `/api/job-files/${fileId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "files"] });
      toast({ title: "File deleted", description: "Document has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete file", variant: "destructive" });
    },
  });

  const handleUpload = () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("category", uploadCategory);
    formData.append("visibility", uploadVisibility);

    uploadMutation.mutate(formData);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const openUploadDialog = () => {
    setSelectedFile(null);
    setUploadCategory("documents");
    setUploadVisibility("internal");
    setUploadDialogOpen(true);
  };

  const filteredFiles = useMemo(() => {
    if (activeCategory === "all") return files;
    return files.filter(f => f.category === activeCategory);
  }, [files, activeCategory]);

  const fileCounts = useMemo(() => {
    const counts: Record<string, number> = { all: files.length };
    CATEGORIES.forEach(cat => {
      if (cat.value !== "all") {
        counts[cat.value] = files.filter(f => f.category === cat.value).length;
      }
    });
    return counts;
  }, [files]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-3xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <FolderOpen className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle data-testid="drawer-title-documents">Job Documents</SheetTitle>
                <SheetDescription className="mt-0.5">{jobName}</SheetDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                onClick={openUploadDialog}
                data-testid="button-upload-document"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenChange(false)}
                data-testid="button-close-drawer"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 flex flex-col overflow-hidden">
          <Tabs value={activeCategory} onValueChange={setActiveCategory} className="flex-1 flex flex-col">
            <div className="px-6 pt-4 pb-2 border-b shrink-0">
              <TabsList className="grid grid-cols-5 gap-1">
                {CATEGORIES.map(cat => (
                  <TabsTrigger
                    key={cat.value}
                    value={cat.value}
                    className="flex items-center gap-1.5 text-xs"
                    data-testid={`tab-${cat.value}`}
                  >
                    <cat.icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{cat.label}</span>
                    {fileCounts[cat.value] > 0 && (
                      <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                        {fileCounts[cat.value]}
                      </Badge>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <ScrollArea className="flex-1 p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <FolderOpen className="h-12 w-12 text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">
                    {activeCategory === "all" 
                      ? "No documents uploaded yet" 
                      : `No ${activeCategory} files found`}
                  </p>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={openUploadDialog}
                    data-testid="button-upload-first"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Upload First Document
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredFiles.map(file => {
                    const IconComponent = getFileIcon(file.mimeType);
                    return (
                      <Card 
                        key={file.id} 
                        className="hover-elevate"
                        data-testid={`card-file-${file.id}`}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center gap-4">
                            <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center shrink-0">
                              <IconComponent className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate" data-testid={`text-filename-${file.id}`}>
                                {file.filename}
                              </p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <Badge variant="secondary" className="text-xs">
                                  {file.category || "Uncategorized"}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {file.visibility}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {formatDate(file.createdAt)}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  window.open(`/api/job-files/${file.id}/download`, "_blank");
                                }}
                                data-testid={`button-download-${file.id}`}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  if (confirm("Are you sure you want to delete this file?")) {
                                    deleteMutation.mutate(file.id);
                                  }
                                }}
                                data-testid={`button-delete-${file.id}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </Tabs>
        </div>

        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Upload Document</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>File</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileSelect}
                  data-testid="input-file"
                />
                <div 
                  className="border-2 border-dashed rounded-md p-6 text-center cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {selectedFile ? (
                    <div className="flex items-center justify-center gap-2">
                      <FileIcon className="h-5 w-5 text-primary" />
                      <span className="font-medium">{selectedFile.name}</span>
                      <Badge variant="secondary">{formatFileSize(selectedFile.size)}</Badge>
                    </div>
                  ) : (
                    <div>
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-muted-foreground">Click to select a file</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload-category">Category</Label>
                <Select value={uploadCategory} onValueChange={setUploadCategory}>
                  <SelectTrigger id="upload-category" data-testid="select-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.filter(c => c.value !== "all").map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload-visibility">Visibility</Label>
                <Select value={uploadVisibility} onValueChange={setUploadVisibility}>
                  <SelectTrigger id="upload-visibility" data-testid="select-visibility">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VISIBILITY_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleUpload} 
                disabled={!selectedFile || uploadMutation.isPending}
                data-testid="button-confirm-upload"
              >
                {uploadMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Upload
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SheetContent>
    </Sheet>
  );
}
