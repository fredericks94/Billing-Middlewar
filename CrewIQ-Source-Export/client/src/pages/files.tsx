import { useState, useMemo, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { format } from "date-fns";
import {
  Upload,
  Grid,
  List,
  Search,
  FolderOpen,
  Image,
  FileText,
  FileSpreadsheet,
  FileCode,
  Video,
  File,
  ChevronDown,
  ChevronRight,
  Check,
  Filter,
  MoreHorizontal,
  Plus,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import type { JobFile, InvoiceAttachment, GeneralFile, FileFolder } from "@shared/schema";

type FileType = "image" | "pdf" | "excel" | "word" | "video" | "other";
type FileTag = "daily_logs" | "tasks" | "changes" | "completion" | "credits" | "in_progress" | "issues" | "job_bills" | "job_bills_not_allocated" | "materials_left_over" | "plans" | "questions" | "vendor";

interface FileItem {
  id: number;
  name: string;
  account?: string;
  location?: string;
  jobId?: string;
  jobName?: string;
  relatedTo?: string;
  tags: string[];
  type: FileType;
  uploadedBy: string;
  uploadedAt: Date;
  mimeType?: string;
  storageKey?: string;
  downloadUrl?: string | null;
  originalId?: number; // The original ID without offset for API calls
  source?: "job" | "invoice" | "general";
}

const fileTypeIcons: Record<FileType, typeof Image> = {
  image: Image,
  pdf: FileText,
  excel: FileSpreadsheet,
  word: FileCode,
  video: Video,
  other: File,
};

const fileTypeColors: Record<FileType, string> = {
  image: "text-green-500",
  pdf: "text-red-500",
  excel: "text-emerald-600",
  word: "text-blue-600",
  video: "text-purple-500",
  other: "text-muted-foreground",
};

const tagOptions: { id: FileTag; label: string; color: string }[] = [
  { id: "daily_logs", label: "Job Logs", color: "bg-blue-500" },
  { id: "tasks", label: "Tasks", color: "bg-purple-500" },
  { id: "changes", label: "Changes", color: "bg-orange-500" },
  { id: "completion", label: "Completion", color: "bg-green-500" },
  { id: "credits", label: "Credits", color: "bg-pink-500" },
  { id: "in_progress", label: "In Progress", color: "bg-yellow-500" },
  { id: "issues", label: "Issues", color: "bg-red-500" },
  { id: "job_bills", label: "Job Bills", color: "bg-indigo-500" },
  { id: "job_bills_not_allocated", label: "Job Bills not allocated", color: "bg-gray-500" },
  { id: "materials_left_over", label: "Materials left over", color: "bg-amber-500" },
  { id: "plans", label: "Plans", color: "bg-cyan-500" },
  { id: "questions", label: "Questions", color: "bg-violet-500" },
  { id: "vendor", label: "Vendor", color: "bg-teal-500" },
];

const typeFilters: { id: FileType; label: string; icon: typeof Image }[] = [
  { id: "image", label: "Image", icon: Image },
  { id: "video", label: "Video", icon: Video },
  { id: "pdf", label: "PDF", icon: FileText },
  { id: "excel", label: "Excel", icon: FileSpreadsheet },
  { id: "word", label: "Word", icon: FileCode },
  { id: "other", label: "Other", icon: File },
];

function getFileType(mimeType?: string, filename?: string): FileType {
  if (!mimeType && !filename) return "other";
  
  const mime = mimeType?.toLowerCase() || "";
  const ext = filename?.split(".").pop()?.toLowerCase() || "";
  
  if (mime.startsWith("image/") || ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ext)) {
    return "image";
  }
  if (mime === "application/pdf" || ext === "pdf") {
    return "pdf";
  }
  if (mime.includes("spreadsheet") || mime.includes("excel") || ["xlsx", "xls", "csv"].includes(ext)) {
    return "excel";
  }
  if (mime.includes("word") || mime.includes("document") || ["doc", "docx"].includes(ext)) {
    return "word";
  }
  if (mime.startsWith("video/") || ["mp4", "mov", "avi", "webm"].includes(ext)) {
    return "video";
  }
  return "other";
}

function FileSidebar({
  selectedTags,
  onTagToggle,
  selectedTypes,
  onTypeToggle,
}: {
  selectedTags: Set<string>;
  onTagToggle: (tag: string) => void;
  selectedTypes: Set<string>;
  onTypeToggle: (type: string) => void;
}) {
  const [tagsOpen, setTagsOpen] = useState(true);
  const [typesOpen, setTypesOpen] = useState(true);

  return (
    <div className="w-64 border-r bg-sidebar h-full overflow-y-auto text-sidebar-foreground">
      <div className="p-4 space-y-4">
        <Collapsible open={tagsOpen} onOpenChange={setTagsOpen}>
          <CollapsibleTrigger className="flex items-center gap-2 w-full text-sm font-medium text-sidebar-foreground/70 hover:text-sidebar-foreground">
            {tagsOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            TAGS
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 space-y-1">
            {tagOptions.map((tag) => (
              <button
                key={tag.id}
                onClick={() => onTagToggle(tag.id)}
                className={`flex items-center gap-2 w-full px-2 py-1.5 text-sm rounded-md hover-elevate text-sidebar-foreground ${
                  selectedTags.has(tag.id) ? "bg-sidebar-accent" : ""
                }`}
                data-testid={`filter-tag-${tag.id}`}
              >
                <div className={`w-3 h-3 rounded-sm ${tag.color}`} />
                <span className="flex-1 text-left">{tag.label}</span>
                {selectedTags.has(tag.id) && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </CollapsibleContent>
        </Collapsible>

        <Collapsible open={typesOpen} onOpenChange={setTypesOpen}>
          <CollapsibleTrigger className="flex items-center gap-2 w-full text-sm font-medium text-sidebar-foreground/70 hover:text-sidebar-foreground">
            {typesOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            TYPE
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 space-y-1">
            {typeFilters.map((type) => {
              const Icon = type.icon;
              return (
                <button
                  key={type.id}
                  onClick={() => onTypeToggle(type.id)}
                  className={`flex items-center gap-2 w-full px-2 py-1.5 text-sm rounded-md hover-elevate text-sidebar-foreground ${
                    selectedTypes.has(type.id) ? "bg-sidebar-accent" : ""
                  }`}
                  data-testid={`filter-type-${type.id}`}
                >
                  <Icon className={`h-4 w-4 ${fileTypeColors[type.id]}`} />
                  <span className="flex-1 text-left">{type.label}</span>
                  {selectedTypes.has(type.id) && <Check className="h-4 w-4 text-primary" />}
                </button>
              );
            })}
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}

export default function FilesPage() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set());
  const [selectedFiles, setSelectedFiles] = useState<Set<number>>(new Set());
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);

  const { data: jobFiles = [], isLoading: loadingJobFiles } = useQuery<JobFile[]>({
    queryKey: ["/api/files"],
  });

  const { data: invoiceAttachments = [], isLoading: loadingAttachments } = useQuery<InvoiceAttachment[]>({
    queryKey: ["/api/invoice-attachments"],
  });

  const { data: generalFilesData = [], isLoading: loadingGeneralFiles } = useQuery<GeneralFile[]>({
    queryKey: ["/api/general-files"],
  });

  const { data: folders = [] } = useQuery<FileFolder[]>({
    queryKey: ["/api/folders"],
  });

  const createFolderMutation = useMutation({
    mutationFn: (name: string) => apiRequest("POST", "/api/folders", { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/folders"] });
      toast({ title: "Folder created successfully" });
      setFolderDialogOpen(false);
      setNewFolderName("");
    },
    onError: () => {
      toast({ title: "Failed to create folder", variant: "destructive" });
    },
  });

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("tags", JSON.stringify([]));

      const response = await fetch("/api/general-files", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      queryClient.invalidateQueries({ queryKey: ["/api/general-files"] });
      toast({ title: "File uploaded successfully" });
    } catch (error) {
      toast({ title: "Failed to upload file", variant: "destructive" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleCreateFolder = () => {
    if (!newFolderName.trim()) return;
    createFolderMutation.mutate(newFolderName.trim());
  };

  const files: FileItem[] = useMemo(() => {
    const allFiles: FileItem[] = [];

    jobFiles.forEach((file) => {
      allFiles.push({
        id: file.id,
        originalId: file.id,
        source: "job",
        name: file.filename,
        jobId: file.jobId,
        tags: file.category ? [file.category] : [],
        type: getFileType(file.mimeType || undefined, file.filename),
        uploadedBy: String(file.uploadedByUserId || "Unknown"),
        uploadedAt: new Date(file.createdAt),
        mimeType: file.mimeType || undefined,
        storageKey: file.storageKey,
      });
    });

    invoiceAttachments.forEach((att) => {
      allFiles.push({
        id: att.id + 100000,
        originalId: att.id,
        source: "invoice",
        name: att.fileName,
        relatedTo: `Email #${att.emailId}`,
        tags: ["job_bills"],
        type: getFileType(att.fileType, att.fileName),
        uploadedBy: att.uploadedBy || "System",
        uploadedAt: new Date(att.uploadedAt),
        mimeType: att.fileType,
        storageKey: att.filePath,
      });
    });

    generalFilesData.forEach((file: any) => {
      allFiles.push({
        id: file.id + 200000,
        originalId: file.id,
        source: "general",
        name: file.name,
        tags: file.tags || [],
        type: getFileType(file.mimeType || undefined, file.name),
        uploadedBy: String(file.uploadedByUserId || "Unknown"),
        uploadedAt: new Date(file.createdAt),
        mimeType: file.mimeType || undefined,
        storageKey: file.storageKey,
        downloadUrl: file.downloadUrl,
      });
    });

    return allFiles.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
  }, [jobFiles, invoiceAttachments, generalFilesData]);

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = file.name?.toLowerCase().includes(query) || false;
        const uploadedByMatch = String(file.uploadedBy || "").toLowerCase().includes(query);
        const jobNameMatch = file.jobName?.toLowerCase().includes(query) || false;
        if (!nameMatch && !uploadedByMatch && !jobNameMatch) {
          return false;
        }
      }

      if (selectedTags.size > 0) {
        const hasMatchingTag = file.tags.some((tag) => selectedTags.has(tag));
        if (!hasMatchingTag) return false;
      }

      if (selectedTypes.size > 0) {
        if (!selectedTypes.has(file.type)) return false;
      }

      return true;
    });
  }, [files, searchQuery, selectedTags, selectedTypes]);

  const handleTagToggle = (tag: string) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) {
        next.delete(tag);
      } else {
        next.add(tag);
      }
      return next;
    });
  };

  const handleTypeToggle = (type: string) => {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  };

  const handleFileSelect = (fileId: number) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) {
        next.delete(fileId);
      } else {
        next.add(fileId);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedFiles.size === filteredFiles.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(filteredFiles.map((f) => f.id)));
    }
  };

  const handleDownload = async (file: FileItem) => {
    try {
      let downloadUrl = file.downloadUrl;
      
      // If no direct URL, fetch it from the appropriate API based on source
      if (!downloadUrl && file.originalId) {
        let apiUrl = "";
        
        switch (file.source) {
          case "general":
            apiUrl = `/api/general-files/${file.originalId}/download`;
            break;
          case "job":
            apiUrl = `/api/job-files/${file.originalId}/download`;
            break;
          case "invoice":
            apiUrl = `/api/invoice-attachments/${file.originalId}/download`;
            break;
        }
        
        if (apiUrl) {
          const response = await fetch(apiUrl);
          if (!response.ok) throw new Error("Failed to get download URL");
          const data = await response.json();
          downloadUrl = data.url;
        }
      }
      
      if (!downloadUrl) {
        toast({ title: "Download not available", variant: "destructive" });
        return;
      }
      
      // Open in new tab or trigger download
      window.open(downloadUrl, "_blank");
    } catch (error) {
      console.error("Download error:", error);
      toast({ title: "Failed to download file", variant: "destructive" });
    }
  };

  const handleViewFile = (file: FileItem) => {
    if (file.downloadUrl) {
      window.open(file.downloadUrl, "_blank");
    } else {
      handleDownload(file);
    }
  };

  const isLoading = loadingJobFiles || loadingAttachments || loadingGeneralFiles;

  return (
    <div className="flex h-full">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileUpload}
        data-testid="input-file-upload"
      />

      <Dialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Folder</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="folder-name">Folder Name</Label>
            <Input
              id="folder-name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Enter folder name"
              className="mt-2"
              data-testid="input-folder-name"
              onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFolderDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleCreateFolder} 
              disabled={createFolderMutation.isPending || !newFolderName.trim()}
              data-testid="button-create-folder-confirm"
            >
              {createFolderMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FileSidebar
        selectedTags={selectedTags}
        onTagToggle={handleTagToggle}
        selectedTypes={selectedTypes}
        onTypeToggle={handleTypeToggle}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b p-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Button 
              variant="default" 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              data-testid="button-upload-file"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Upload
            </Button>
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="icon"
              onClick={() => setViewMode("list")}
              data-testid="button-view-list"
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="icon"
              onClick={() => setViewMode("grid")}
              data-testid="button-view-grid"
            >
              <Grid className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search files..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-files"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {filteredFiles.length} files
            </span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setFolderDialogOpen(true)}
              data-testid="button-add-folder"
            >
              <Plus className="h-4 w-4 mr-1" />
              Folder
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredFiles.length === 0 && folders.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <FolderOpen className="h-16 w-16 mb-4 opacity-30" />
              <p className="text-lg font-medium">No files found</p>
              <p className="text-sm">Upload files or adjust your filters</p>
            </div>
          ) : viewMode === "list" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">
                    <Checkbox
                      checked={selectedFiles.size === filteredFiles.length && filteredFiles.length > 0}
                      onCheckedChange={handleSelectAll}
                      data-testid="checkbox-select-all"
                    />
                  </TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Job</TableHead>
                  <TableHead>Related To</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Uploaded By</TableHead>
                  <TableHead>Uploaded At</TableHead>
                  <TableHead className="w-8"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {folders.map((folder) => (
                  <TableRow
                    key={`folder-${folder.id}`}
                    className="hover-elevate cursor-pointer bg-muted/30"
                    data-testid={`row-folder-${folder.id}`}
                    onClick={() => setCurrentFolderId(folder.id)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox disabled data-testid={`checkbox-folder-${folder.id}`} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <FolderOpen className="h-4 w-4 text-amber-500" />
                        <span className="font-medium">{folder.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">-</TableCell>
                    <TableCell className="text-muted-foreground">-</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell className="text-muted-foreground">-</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>
                      <Badge variant="outline">Folder</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">-</TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(folder.createdAt), "dd MMM yyyy, HH:mm")}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`button-folder-menu-${folder.id}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem data-testid={`menu-rename-folder-${folder.id}`}>Rename</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" data-testid={`menu-delete-folder-${folder.id}`}>
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredFiles.map((file) => {
                  const TypeIcon = fileTypeIcons[file.type];
                  return (
                    <TableRow
                      key={file.id}
                      className="hover-elevate cursor-pointer"
                      data-testid={`row-file-${file.id}`}
                      onClick={() => handleViewFile(file)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedFiles.has(file.id)}
                          onCheckedChange={() => handleFileSelect(file.id)}
                          data-testid={`checkbox-file-${file.id}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <TypeIcon className={`h-4 w-4 ${fileTypeColors[file.type]}`} />
                          <span className="font-medium truncate max-w-[200px]">{file.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{file.account || "-"}</TableCell>
                      <TableCell className="text-muted-foreground">{file.location || "-"}</TableCell>
                      <TableCell>
                        {file.jobId ? (
                          <Link href={`/jobs/${file.jobId}`}>
                            <span className="text-primary hover:underline" data-testid={`link-job-${file.jobId}`}>
                              {file.jobName || file.jobId}
                            </span>
                          </Link>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{file.relatedTo || "-"}</TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          {file.tags.map((tag) => {
                            const tagInfo = tagOptions.find((t) => t.id === tag);
                            return (
                              <Badge key={tag} variant="secondary" className="text-xs">
                                {tagInfo?.label || tag}
                              </Badge>
                            );
                          })}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {file.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{file.uploadedBy}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(file.uploadedAt, "dd MMM yyyy, HH:mm")}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-file-menu-${file.id}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem 
                              data-testid={`menu-download-${file.id}`}
                              onClick={(e) => { e.stopPropagation(); handleDownload(file); }}
                            >
                              Download
                            </DropdownMenuItem>
                            <DropdownMenuItem data-testid={`menu-rename-${file.id}`}>Rename</DropdownMenuItem>
                            <DropdownMenuItem data-testid={`menu-move-${file.id}`}>Move to folder</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" data-testid={`menu-delete-${file.id}`}>
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="p-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {folders.map((folder) => (
                <div
                  key={`folder-${folder.id}`}
                  className="border rounded-md p-3 hover-elevate cursor-pointer bg-muted/30"
                  data-testid={`card-folder-${folder.id}`}
                  onClick={() => setCurrentFolderId(folder.id)}
                >
                  <div className="flex items-center justify-center h-20 bg-muted rounded-md mb-2">
                    <FolderOpen className="h-10 w-10 text-amber-500" />
                  </div>
                  <p className="text-sm font-medium truncate">{folder.name}</p>
                  <p className="text-xs text-muted-foreground truncate">Folder</p>
                </div>
              ))}
              {filteredFiles.map((file) => {
                const TypeIcon = fileTypeIcons[file.type];
                return (
                  <div
                    key={file.id}
                    className="border rounded-md p-3 hover-elevate cursor-pointer"
                    data-testid={`card-file-${file.id}`}
                    onClick={() => handleViewFile(file)}
                  >
                    <div className="flex items-center justify-center h-20 bg-muted rounded-md mb-2">
                      <TypeIcon className={`h-10 w-10 ${fileTypeColors[file.type]}`} />
                    </div>
                    <p className="text-sm font-medium truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {format(file.uploadedAt, "dd MMM yyyy")}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
