import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "wouter";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Ruler,
  Plus,
  FileImage,
  Eye,
  Clock,
  CheckCircle2,
  Upload,
  ArrowRight,
  X,
  Loader2,
  FileText,
} from "lucide-react";
import type { Takeoff, InsertTakeoff } from "@shared/schema";

interface TakeoffDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobName: string;
  jobtreadId?: string;
}

const takeoffFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  notes: z.string().optional(),
});

type TakeoffFormData = z.infer<typeof takeoffFormSchema>;

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "completed":
      return "default";
    case "in_progress":
      return "secondary";
    default:
      return "outline";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Complete";
    default:
      return status;
  }
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = new Date(date);
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function TakeoffDrawer({
  open,
  onOpenChange,
  jobId,
  jobName,
  jobtreadId,
}: TakeoffDrawerProps) {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingTakeoffId, setUploadingTakeoffId] = useState<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: allTakeoffs, isLoading } = useQuery<Takeoff[]>({
    queryKey: ["/api/takeoffs"],
    enabled: open,
  });

  const jobTakeoffs = allTakeoffs?.filter(
    (t) => t.jobId === jobtreadId || t.jobId === String(jobId)
  ) || [];

  const form = useForm<TakeoffFormData>({
    resolver: zodResolver(takeoffFormSchema),
    defaultValues: {
      name: "",
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertTakeoff>) => {
      const response = await apiRequest("POST", "/api/takeoffs", data);
      return response.json();
    },
    onSuccess: async (newTakeoff: Takeoff) => {
      // Invalidate both the global list and job-specific query
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs"] });
      const effectiveJobId = jobtreadId || String(jobId);
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", effectiveJobId] });
      
      if (selectedFile && newTakeoff.id) {
        await handleUploadPdf(newTakeoff.id, selectedFile);
        setSelectedFile(null);
      }
      
      setShowForm(false);
      form.reset();
      toast({
        title: "Takeoff Created",
        description: selectedFile 
          ? "Takeoff created and PDF uploaded successfully." 
          : "New digital takeoff has been created for this job.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create takeoff.",
        variant: "destructive",
      });
    },
  });

  const handleUploadPdf = async (takeoffId: number, file: File) => {
    setIsUploading(true);
    setUploadingTakeoffId(takeoffId);
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const response = await fetch(`/api/takeoffs/${takeoffId}/upload-plan`, {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }
      
      // Invalidate both global and job-specific queries
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs"] });
      const effectiveJobId = jobtreadId || String(jobId);
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", effectiveJobId] });
      toast({
        title: "PDF Uploaded",
        description: "Plan has been attached to the takeoff.",
      });
    } catch (error: any) {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload PDF.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setUploadingTakeoffId(null);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        toast({
          title: "Invalid File",
          description: "Please select a PDF file.",
          variant: "destructive",
        });
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUploadToExisting = async (takeoffId: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    if (file.type !== 'application/pdf') {
      toast({
        title: "Invalid File",
        description: "Please select a PDF file.",
        variant: "destructive",
      });
      return;
    }
    
    await handleUploadPdf(takeoffId, file);
    event.target.value = '';
  };

  const handleSubmit = (data: TakeoffFormData) => {
    const payload: Partial<InsertTakeoff> = {
      name: data.name,
      jobId: jobtreadId || String(jobId),
      jobName: jobName,
      notes: data.notes || null,
      status: "in_progress",
    };

    createMutation.mutate(payload);
  };

  const handleClose = () => {
    setShowForm(false);
    form.reset();
    setSelectedFile(null);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
              <Ruler className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <SheetTitle className="text-left">Digital Takeoffs</SheetTitle>
              <p className="text-sm text-muted-foreground text-left">{jobName}</p>
            </div>
          </div>
        </SheetHeader>

        <div className="py-6 space-y-6">
          {!showForm ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Job Takeoffs</h3>
                <Button
                  size="sm"
                  onClick={() => setShowForm(true)}
                  data-testid="button-new-takeoff"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  New Takeoff
                </Button>
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : jobTakeoffs.length > 0 ? (
                <div className="space-y-3">
                  {jobTakeoffs.map((takeoff) => (
                    <Card
                      key={takeoff.id}
                      className="hover-elevate"
                      data-testid={`card-takeoff-${takeoff.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center shrink-0">
                              <FileImage className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className="font-medium truncate"
                                data-testid={`text-takeoff-name-${takeoff.id}`}
                              >
                                {takeoff.name}
                              </p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <Badge
                                  variant={getStatusBadgeVariant(takeoff.status || "draft")}
                                  className="text-xs"
                                  data-testid={`badge-takeoff-status-${takeoff.id}`}
                                >
                                  {takeoff.status === "in_progress" && (
                                    <Clock className="h-3 w-3 mr-1" />
                                  )}
                                  {takeoff.status === "completed" && (
                                    <CheckCircle2 className="h-3 w-3 mr-1" />
                                  )}
                                  {getStatusLabel(takeoff.status || "draft")}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {formatDate(takeoff.createdAt)}
                                </span>
                              </div>
                              {takeoff.notes && (
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                  {takeoff.notes}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col gap-2">
                            {!takeoff.planFilePath && (
                              <div className="relative">
                                <input
                                  type="file"
                                  accept="application/pdf"
                                  onChange={(e) => handleUploadToExisting(takeoff.id, e)}
                                  className="absolute inset-0 opacity-0 cursor-pointer"
                                  disabled={isUploading && uploadingTakeoffId === takeoff.id}
                                  data-testid={`input-upload-pdf-${takeoff.id}`}
                                />
                                <Button
                                  size="sm"
                                  variant="default"
                                  disabled={isUploading && uploadingTakeoffId === takeoff.id}
                                  data-testid={`button-upload-pdf-${takeoff.id}`}
                                >
                                  {isUploading && uploadingTakeoffId === takeoff.id ? (
                                    <>
                                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                                      Uploading
                                    </>
                                  ) : (
                                    <>
                                      <Upload className="h-4 w-4 mr-1" />
                                      Upload PDF
                                    </>
                                  )}
                                </Button>
                              </div>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              asChild
                              data-testid={`button-view-takeoff-${takeoff.id}`}
                            >
                              <Link href={`/takeoffs/${takeoff.id}`}>
                                <Eye className="h-4 w-4 mr-1" />
                                Open
                              </Link>
                            </Button>
                          </div>
                        </div>
                        {takeoff.planFilePath && (
                          <div className="mt-2 pt-2 border-t flex items-center gap-2">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">PDF plan attached</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                      <Upload className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-2">No Takeoffs Yet</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mb-4">
                      Upload PDF plans to start measuring. Scale calibration, length, area,
                      and count tools will be available.
                    </p>
                    <Button onClick={() => setShowForm(true)} data-testid="button-create-first-takeoff">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Takeoff
                    </Button>
                  </CardContent>
                </Card>
              )}

              {jobTakeoffs.length > 0 && (
                <div className="pt-4 border-t">
                  <Button variant="outline" className="w-full" asChild data-testid="button-view-all-takeoffs">
                    <Link href="/takeoffs">
                      View All Takeoffs
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Link>
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">New Takeoff</h3>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    form.reset();
                    setSelectedFile(null);
                  }}
                  data-testid="button-cancel-form"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Takeoff Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={`${jobName} - Plans`}
                            {...field}
                            data-testid="input-takeoff-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes (Optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Add any notes about this takeoff..."
                            rows={3}
                            {...field}
                            data-testid="input-takeoff-notes"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="space-y-2">
                    <FormLabel>PDF Plan (Optional)</FormLabel>
                    <div className="relative">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/pdf"
                        onChange={handleFileSelect}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        data-testid="input-takeoff-pdf"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        data-testid="button-select-pdf"
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        {selectedFile ? selectedFile.name : "Select PDF Plan"}
                      </Button>
                    </div>
                    {selectedFile && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <FileText className="h-4 w-4" />
                        <span className="truncate flex-1">{selectedFile.name}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          data-testid="button-remove-pdf"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      You can also upload the PDF after creating the takeoff.
                    </p>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setShowForm(false);
                        form.reset();
                        setSelectedFile(null);
                      }}
                      data-testid="button-cancel-takeoff"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={createMutation.isPending}
                      data-testid="button-submit-takeoff"
                    >
                      {createMutation.isPending ? "Creating..." : "Create Takeoff"}
                    </Button>
                  </div>
                </form>
              </Form>

              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground">
                    After creating the takeoff, you'll be able to upload PDF plans and start
                    measuring areas, lengths, and counts directly on the plans.
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
