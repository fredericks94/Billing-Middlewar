import { useState, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, ArrowRight, X, ChevronDown, ChevronUp, Building2, Briefcase, Check, XCircle, Pencil, Plus, Calendar, DollarSign, AlertTriangle } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { JobtreadJob, JobtreadVendorCached } from "@shared/schema";
import { RecordExpenseDialog } from "@/components/record-expense-dialog";

type UploadStatus = "idle" | "uploading" | "processing" | "success" | "error";

interface LineItem {
  description: string;
  amount: number;
  quantity?: number;
  unitPrice?: number;
  category?: string;
}

interface UploadResult {
  success: boolean;
  emailId?: number;
  error?: string;
  vendorName?: string;
  vendorId?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  total?: number;
  subtotal?: number;
  gst?: number;
  jobId?: string | null;
  jobName?: string | null;
  jobMatchReason?: string;
  jobConfidence?: number;
  confidence?: number;
  lineItems?: LineItem[];
  riskFlags?: string[];
  preAssigned?: boolean;
}

export default function UploadInvoicePage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [preAssignOpen, setPreAssignOpen] = useState(false);
  const [preSelectedJobId, setPreSelectedJobId] = useState<string | null>(null);
  const [preSelectedJobName, setPreSelectedJobName] = useState<string | null>(null);
  const [preSelectedVendorId, setPreSelectedVendorId] = useState<string | null>(null);
  const [preSelectedVendorName, setPreSelectedVendorName] = useState<string | null>(null);
  
  const [jobPickerOpen, setJobPickerOpen] = useState(false);
  const [vendorPickerOpen, setVendorPickerOpen] = useState(false);
  const [jobSearchQuery, setJobSearchQuery] = useState("");
  const [vendorSearchQuery, setVendorSearchQuery] = useState("");
  
  const [successJobPickerOpen, setSuccessJobPickerOpen] = useState(false);
  const [successJobSearchQuery, setSuccessJobSearchQuery] = useState("");
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [currentJobName, setCurrentJobName] = useState<string | null>(null);
  const [recordExpenseOpen, setRecordExpenseOpen] = useState(false);

  const { data: jobs = [], isLoading: isLoadingJobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
    enabled: jobPickerOpen || successJobPickerOpen,
  });

  const { data: vendors = [], isLoading: isLoadingVendors } = useQuery<JobtreadVendorCached[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
    enabled: vendorPickerOpen,
  });

  const filteredJobs = jobs.filter(job => {
    const query = jobSearchQuery.toLowerCase();
    return (
      job.name?.toLowerCase().includes(query) ||
      job.number?.toLowerCase().includes(query) ||
      job.address?.toLowerCase().includes(query) ||
      job.customerName?.toLowerCase().includes(query)
    );
  });

  const successFilteredJobs = jobs.filter(job => {
    const query = successJobSearchQuery.toLowerCase();
    return (
      job.name?.toLowerCase().includes(query) ||
      job.number?.toLowerCase().includes(query) ||
      job.address?.toLowerCase().includes(query) ||
      job.customerName?.toLowerCase().includes(query)
    );
  });

  const filteredVendors = vendors.filter(vendor => {
    const query = vendorSearchQuery.toLowerCase();
    return vendor.name?.toLowerCase().includes(query);
  });

  const approveMutation = useMutation({
    mutationFn: async ({ emailId, jobId, jobName }: { emailId: number; jobId?: string | null; jobName?: string | null }) => {
      if (jobId) {
        await apiRequest("PATCH", `/api/emails/${emailId}`, { jobId, jobName });
      }
      const response = await apiRequest("POST", `/api/emails/${emailId}/approve`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({
        title: "Invoice approved",
        description: "The invoice has been approved and synced successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Approval failed",
        description: error instanceof Error ? error.message : "Failed to approve invoice",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (emailId: number) => {
      const response = await apiRequest("POST", `/api/emails/${emailId}/reject`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({
        title: "Invoice rejected",
        description: "The invoice has been rejected.",
      });
    },
    onError: (error) => {
      toast({
        title: "Rejection failed",
        description: error instanceof Error ? error.message : "Failed to reject invoice",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = useCallback((file: File) => {
    if (file.type !== 'application/pdf') {
      toast({
        title: "Invalid file type",
        description: "Please select a PDF file.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 20MB.",
        variant: "destructive",
      });
      return;
    }
    setSelectedFile(file);
    setStatus("idle");
    setResult(null);
  }, [toast]);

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
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleRemoveFile = useCallback(() => {
    setSelectedFile(null);
    setStatus("idle");
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleUpload = useCallback(async () => {
    if (!selectedFile) {
      toast({
        title: "No file selected",
        description: "Please select a PDF file to upload.",
        variant: "destructive",
      });
      return;
    }

    setStatus("uploading");
    setProgress(10);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      
      if (preSelectedJobId) {
        formData.append("preSelectedJobId", preSelectedJobId);
        formData.append("preSelectedJobName", preSelectedJobName || "");
      }
      if (preSelectedVendorId) {
        formData.append("preSelectedVendorId", preSelectedVendorId);
        formData.append("preSelectedVendorName", preSelectedVendorName || "");
      }

      setProgress(30);
      setStatus("processing");

      const response = await fetch("/api/invoices/upload", {
        method: "POST",
        body: formData,
      });

      setProgress(80);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Upload failed");
      }

      const data = await response.json();
      setProgress(100);
      setStatus("success");
      setResult({
        success: true,
        emailId: data.emailId,
        vendorName: data.vendorName,
        vendorId: data.vendorId,
        invoiceNumber: data.invoiceNumber,
        invoiceDate: data.invoiceDate,
        dueDate: data.dueDate,
        total: data.total,
        subtotal: data.subtotal,
        gst: data.gst,
        jobId: data.jobId,
        jobName: data.jobName,
        jobMatchReason: data.jobMatchReason,
        jobConfidence: data.jobConfidence,
        confidence: data.confidence,
        lineItems: data.lineItems,
        riskFlags: data.riskFlags,
        preAssigned: data.preAssigned,
      });
      
      setCurrentJobId(data.jobId);
      setCurrentJobName(data.jobName);

      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });

      toast({
        title: "Invoice uploaded successfully",
        description: "The invoice has been processed. You can now approve or review it.",
      });
    } catch (error) {
      setStatus("error");
      const errorMessage = error instanceof Error ? error.message : "Failed to upload invoice";
      setResult({
        success: false,
        error: errorMessage,
      });

      toast({
        title: "Upload failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  }, [selectedFile, preSelectedJobId, preSelectedJobName, preSelectedVendorId, preSelectedVendorName, toast]);

  const handleReset = useCallback(() => {
    setSelectedFile(null);
    setStatus("idle");
    setProgress(0);
    setResult(null);
    setCurrentJobId(null);
    setCurrentJobName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleViewInvoice = useCallback(() => {
    if (result?.emailId) {
      setLocation("/review");
    }
  }, [result, setLocation]);

  const handleApprove = useCallback(async () => {
    if (!result?.emailId) return;
    await approveMutation.mutateAsync({
      emailId: result.emailId,
      jobId: currentJobId,
      jobName: currentJobName,
    });
  }, [result, currentJobId, currentJobName, approveMutation]);

  const handleReject = useCallback(async () => {
    if (!result?.emailId) return;
    await rejectMutation.mutateAsync(result.emailId);
  }, [result, rejectMutation]);

  const formatCurrency = (amount: number | null | undefined, currency: string = "AUD") => {
    if (amount === null || amount === undefined) return "N/A";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency,
    }).format(amount);
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "N/A";
    try {
      return new Date(dateStr).toLocaleDateString("en-AU", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const isApproving = approveMutation.isPending;
  const isRejecting = rejectMutation.isPending;
  const isApproved = approveMutation.isSuccess;
  const isRejected = rejectMutation.isSuccess;

  return (
    <div className="container max-w-4xl mx-auto px-6 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="heading-upload-invoice">
            Receipts
          </h1>
          <p className="text-muted-foreground">
            Manually upload invoices that weren't received via email. The invoice will be processed by AI and added to the review queue.
          </p>
        </div>
        <Button 
          onClick={() => setRecordExpenseOpen(true)}
          className="shrink-0"
          data-testid="button-record-expense"
        >
          <Plus className="h-4 w-4 mr-2" />
          Record Expense
        </Button>
      </div>

      {status !== "success" && (
        <Card>
          <Collapsible open={preAssignOpen} onOpenChange={setPreAssignOpen}>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover-elevate rounded-t-xl">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <CardTitle className="text-base">Pre-assign Job & Vendor</CardTitle>
                      <CardDescription>
                        Optional: Override AI extraction by selecting job/vendor before upload
                      </CardDescription>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" data-testid="button-toggle-preassign">
                    {preAssignOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Job</label>
                    <Popover open={jobPickerOpen} onOpenChange={setJobPickerOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-between"
                          data-testid="button-select-job"
                        >
                          {preSelectedJobName ? (
                            <span className="truncate">{preSelectedJobName}</span>
                          ) : (
                            <span className="text-muted-foreground">Select a job...</span>
                          )}
                          <ChevronDown className="h-4 w-4 ml-2 flex-shrink-0" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-80 p-0" align="start">
                        <Command shouldFilter={false}>
                          <CommandInput 
                            placeholder="Search jobs by name, number, or address..." 
                            value={jobSearchQuery}
                            onValueChange={setJobSearchQuery}
                            data-testid="input-job-search"
                          />
                          <CommandList>
                            <CommandEmpty>
                              {isLoadingJobs ? "Loading jobs..." : "No jobs found."}
                            </CommandEmpty>
                            <CommandGroup>
                              <ScrollArea className="h-[200px]">
                                {filteredJobs.slice(0, 50).map((job) => (
                                  <CommandItem
                                    key={job.jobtreadId}
                                    value={job.jobtreadId}
                                    onSelect={() => {
                                      setPreSelectedJobId(job.jobtreadId);
                                      setPreSelectedJobName(job.name || job.number || "Unknown Job");
                                      setJobPickerOpen(false);
                                      setJobSearchQuery("");
                                    }}
                                    className="cursor-pointer"
                                    data-testid={`option-job-${job.jobtreadId}`}
                                  >
                                    <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                                      <span className="font-medium truncate">
                                        {job.name || job.number || "Unnamed Job"}
                                      </span>
                                      <span className="text-xs text-muted-foreground truncate">
                                        {job.customerName}
                                        {job.address ? ` • ${job.address}` : ""}
                                      </span>
                                    </div>
                                    {preSelectedJobId === job.jobtreadId && (
                                      <Check className="h-4 w-4 ml-2 text-primary" />
                                    )}
                                  </CommandItem>
                                ))}
                              </ScrollArea>
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    {preSelectedJobId && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground"
                        onClick={() => {
                          setPreSelectedJobId(null);
                          setPreSelectedJobName(null);
                        }}
                        data-testid="button-clear-job"
                      >
                        <X className="h-3 w-3 mr-1" />
                        Clear selection
                      </Button>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Vendor</label>
                    <Popover open={vendorPickerOpen} onOpenChange={setVendorPickerOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-between"
                          data-testid="button-select-vendor"
                        >
                          {preSelectedVendorName ? (
                            <span className="truncate">{preSelectedVendorName}</span>
                          ) : (
                            <span className="text-muted-foreground">Select a vendor...</span>
                          )}
                          <ChevronDown className="h-4 w-4 ml-2 flex-shrink-0" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-80 p-0" align="start">
                        <Command shouldFilter={false}>
                          <CommandInput 
                            placeholder="Search vendors..." 
                            value={vendorSearchQuery}
                            onValueChange={setVendorSearchQuery}
                            data-testid="input-vendor-search"
                          />
                          <CommandList>
                            <CommandEmpty>
                              {isLoadingVendors ? "Loading vendors..." : "No vendors found."}
                            </CommandEmpty>
                            <CommandGroup>
                              <ScrollArea className="h-[200px]">
                                {filteredVendors.slice(0, 50).map((vendor) => (
                                  <CommandItem
                                    key={vendor.jobtreadId}
                                    value={vendor.jobtreadId}
                                    onSelect={() => {
                                      setPreSelectedVendorId(vendor.jobtreadId);
                                      setPreSelectedVendorName(vendor.name || "Unknown Vendor");
                                      setVendorPickerOpen(false);
                                      setVendorSearchQuery("");
                                    }}
                                    className="cursor-pointer"
                                    data-testid={`option-vendor-${vendor.jobtreadId}`}
                                  >
                                    <span className="truncate">{vendor.name}</span>
                                    {preSelectedVendorId === vendor.jobtreadId && (
                                      <Check className="h-4 w-4 ml-2 text-primary" />
                                    )}
                                  </CommandItem>
                                ))}
                              </ScrollArea>
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    {preSelectedVendorId && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground"
                        onClick={() => {
                          setPreSelectedVendorId(null);
                          setPreSelectedVendorName(null);
                        }}
                        data-testid="button-clear-vendor"
                      >
                        <X className="h-3 w-3 mr-1" />
                        Clear selection
                      </Button>
                    )}
                  </div>
                </div>
                
                {(preSelectedJobId || preSelectedVendorId) && (
                  <Alert className="border-blue-500/30 bg-blue-500/5">
                    <Check className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <AlertDescription className="text-blue-700 dark:text-blue-300">
                      {preSelectedJobId && preSelectedVendorId
                        ? "Both job and vendor pre-selected. AI extraction will be overridden."
                        : preSelectedJobId
                        ? "Job pre-selected. AI job matching will be overridden."
                        : "Vendor pre-selected. AI vendor detection will be overridden."}
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </CollapsibleContent>
          </Collapsible>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Upload PDF Invoice
          </CardTitle>
          <CardDescription>
            Drag and drop a PDF file or click to browse. Maximum file size: 20MB.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {status === "idle" && !selectedFile && (
            <div
              className={cn(
                "relative border-2 border-dashed rounded-md p-12 text-center transition-colors cursor-pointer",
                isDragging 
                  ? "border-primary bg-primary/5" 
                  : "border-muted-foreground/25 hover:border-primary/50"
              )}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              data-testid="dropzone-upload"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleInputChange}
                data-testid="input-file"
              />
              <div className="flex flex-col items-center gap-4">
                <div className={cn(
                  "p-4 rounded-full",
                  isDragging ? "bg-primary/10" : "bg-muted"
                )}>
                  <Upload className={cn(
                    "h-8 w-8",
                    isDragging ? "text-primary" : "text-muted-foreground"
                  )} />
                </div>
                <div>
                  <p className="font-medium text-lg">
                    {isDragging ? "Drop your PDF here" : "Drag & drop your PDF invoice here"}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    or click to browse files
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  PDF files only, up to 20MB
                </p>
              </div>
            </div>
          )}

          {selectedFile && status === "idle" && (
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-md">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium" data-testid="text-selected-filename">{selectedFile.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={handleRemoveFile} data-testid="button-remove-file">
                  <X className="h-4 w-4" />
                </Button>
                <Button onClick={handleUpload} data-testid="button-upload-invoice">
                  <Upload className="h-4 w-4 mr-2" />
                  Process Invoice
                </Button>
              </div>
            </div>
          )}

          {(status === "uploading" || status === "processing") && (
            <div className="space-y-4 p-6 bg-muted/30 rounded-md">
              <div className="flex items-center gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <div>
                  <p className="font-medium" data-testid="text-processing-status">
                    {status === "uploading" ? "Uploading file..." : "Processing with AI..."}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {status === "uploading" 
                      ? "Uploading your invoice to storage" 
                      : "Extracting invoice details using AI"}
                  </p>
                </div>
              </div>
              <Progress value={progress} className="h-2" data-testid="progress-upload" />
            </div>
          )}

          {status === "success" && result && !isApproved && !isRejected && (
            <div className="space-y-6">
              <Alert className="border-green-500/50 bg-green-500/10">
                <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                <AlertTitle className="text-green-600 dark:text-green-400" data-testid="text-success-title">
                  Invoice Processed Successfully
                </AlertTitle>
                <AlertDescription className="text-green-700 dark:text-green-300 text-sm">
                  Review the extracted details below and choose an action.
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Building2 className="h-3 w-3" />
                    Vendor
                  </div>
                  <p className="font-medium truncate" data-testid="text-result-vendor">
                    {result.vendorName || "Unknown"}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <FileText className="h-3 w-3" />
                    Invoice #
                  </div>
                  <p className="font-mono text-sm" data-testid="text-result-invoice-number">
                    {result.invoiceNumber || "N/A"}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    Date
                  </div>
                  <p className="text-sm" data-testid="text-result-date">
                    {formatDate(result.invoiceDate)}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <DollarSign className="h-3 w-3" />
                    Total
                  </div>
                  <p className="font-mono font-semibold text-gradient-primary" data-testid="text-result-total">
                    {formatCurrency(result.total)}
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Briefcase className="h-3 w-3" />
                    Job Assignment
                  </div>
                  <Popover open={successJobPickerOpen} onOpenChange={setSuccessJobPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-testid="button-change-job"
                      >
                        {currentJobId ? (
                          <>
                            <Pencil className="h-3 w-3 mr-1" />
                            Change
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3 mr-1" />
                            Assign Job
                          </>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 p-0" align="end">
                      <Command shouldFilter={false}>
                        <CommandInput 
                          placeholder="Search jobs by name, number, or address..." 
                          value={successJobSearchQuery}
                          onValueChange={setSuccessJobSearchQuery}
                          data-testid="input-success-job-search"
                        />
                        <CommandList>
                          <CommandEmpty>
                            {isLoadingJobs ? "Loading jobs..." : "No jobs found."}
                          </CommandEmpty>
                          <CommandGroup>
                            <ScrollArea className="h-[200px]">
                              {successFilteredJobs.slice(0, 50).map((job) => (
                                <CommandItem
                                  key={job.jobtreadId}
                                  value={job.jobtreadId}
                                  onSelect={() => {
                                    setCurrentJobId(job.jobtreadId);
                                    setCurrentJobName(job.name || job.number || "Unknown Job");
                                    setSuccessJobPickerOpen(false);
                                    setSuccessJobSearchQuery("");
                                  }}
                                  className="cursor-pointer"
                                  data-testid={`option-success-job-${job.jobtreadId}`}
                                >
                                  <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                                    <span className="font-medium truncate">
                                      {job.name || job.number || "Unnamed Job"}
                                    </span>
                                    <span className="text-xs text-muted-foreground truncate">
                                      {job.customerName}
                                      {job.address ? ` • ${job.address}` : ""}
                                    </span>
                                  </div>
                                  {currentJobId === job.jobtreadId && (
                                    <Check className="h-4 w-4 ml-2 text-primary" />
                                  )}
                                </CommandItem>
                              ))}
                            </ScrollArea>
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="p-3 rounded-md bg-muted/50">
                  <p className="font-medium" data-testid="text-job-name">
                    {currentJobName || "No job assigned"}
                  </p>
                  {result.jobMatchReason && !result.preAssigned && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {result.jobMatchReason}
                    </p>
                  )}
                  {result.preAssigned && currentJobId && (
                    <Badge variant="secondary" className="mt-1 text-xs">
                      Pre-assigned
                    </Badge>
                  )}
                </div>
              </div>

              {result.riskFlags && result.riskFlags.length > 0 && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-3 w-3" />
                      Risk Flags
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {result.riskFlags.map((flag, index) => (
                        <Badge key={index} variant="secondary" className="text-xs bg-amber-500/10 text-amber-700 dark:text-amber-300">
                          {flag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {result.lineItems && result.lineItems.length > 0 && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Line Items ({result.lineItems.length})
                    </p>
                    <div className="space-y-1.5">
                      {result.lineItems.slice(0, 3).map((item, index) => (
                        <div key={index} className="flex items-center justify-between gap-2 text-sm py-1.5 px-2 rounded-sm bg-muted/30">
                          <span className="truncate">{item.description}</span>
                          <span className="font-mono text-sm flex-shrink-0">
                            {formatCurrency(item.amount)}
                          </span>
                        </div>
                      ))}
                      {result.lineItems.length > 3 && (
                        <p className="text-xs text-muted-foreground">
                          +{result.lineItems.length - 3} more items
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}

              <Separator />

              <div className="flex flex-wrap gap-3">
                <Button 
                  onClick={handleApprove}
                  disabled={isApproving || isRejecting}
                  data-testid="button-approve"
                >
                  {isApproving ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4 mr-2" />
                  )}
                  {currentJobId ? "Approve & Assign to Job" : "Approve"}
                </Button>
                <Button 
                  variant="destructive"
                  onClick={handleReject}
                  disabled={isApproving || isRejecting}
                  data-testid="button-reject"
                >
                  {isRejecting ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  Reject
                </Button>
                <Button 
                  variant="outline"
                  onClick={handleViewInvoice}
                  disabled={isApproving || isRejecting}
                  data-testid="button-view-invoice"
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit in Review Queue
                </Button>
              </div>
            </div>
          )}

          {status === "success" && isApproved && (
            <Alert className="border-green-500/50 bg-green-500/10">
              <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
              <AlertTitle className="text-green-600 dark:text-green-400" data-testid="text-approved-title">
                Invoice Approved Successfully
              </AlertTitle>
              <AlertDescription className="space-y-3">
                <p className="text-green-700 dark:text-green-300">
                  The invoice has been approved and synced to your accounting systems.
                </p>
                <div className="flex gap-2 pt-2">
                  <Button onClick={handleReset} data-testid="button-upload-another">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Another
                  </Button>
                  <Button variant="outline" onClick={handleViewInvoice} data-testid="button-view-approved">
                    View in Review Queue
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {status === "success" && isRejected && (
            <Alert className="border-amber-500/50 bg-amber-500/10">
              <XCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <AlertTitle className="text-amber-600 dark:text-amber-400" data-testid="text-rejected-title">
                Invoice Rejected
              </AlertTitle>
              <AlertDescription className="space-y-3">
                <p className="text-amber-700 dark:text-amber-300">
                  The invoice has been rejected and will be auto-deleted after 30 days.
                </p>
                <div className="flex gap-2 pt-2">
                  <Button onClick={handleReset} data-testid="button-upload-another-rejected">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Another
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {status === "error" && result && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle data-testid="text-error-title">Upload Failed</AlertTitle>
              <AlertDescription className="space-y-3">
                <p data-testid="text-error-message">{result.error}</p>
                <Button variant="outline" onClick={handleReset} data-testid="button-try-again">
                  Try Again
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {status !== "success" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Supported File Types</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">PDF</Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-3">
              Upload invoices in PDF format. The AI will extract vendor information, line items, totals, and match to existing jobs when possible.
            </p>
          </CardContent>
        </Card>
      )}

      <RecordExpenseDialog
        open={recordExpenseOpen}
        onOpenChange={setRecordExpenseOpen}
      />
    </div>
  );
}
