import { useState, useCallback, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Upload, Copy, Plus, Trash2, X, Check, ChevronDown, DollarSign, Calendar } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { JobtreadJob, JobtreadVendorCached } from "@shared/schema";

interface RecordExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultJobId?: string;
  defaultJobName?: string;
}

interface LineItem {
  id: string;
  description: string;
  amount: number;
  tax: number;
  gst: number;
  total: number;
  jobId?: string;
  jobName?: string;
}

const dateOptions = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last-week", label: "Last Week" },
  { value: "custom", label: "Custom Date" },
];

const templateOptions = [
  { value: "expense", label: "Expense" },
  { value: "receipt", label: "Receipt" },
  { value: "invoice", label: "Invoice" },
];

export function RecordExpenseDialog({
  open,
  onOpenChange,
  defaultJobId,
  defaultJobName,
}: RecordExpenseDialogProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [selectedJobId, setSelectedJobId] = useState<string | null>(defaultJobId || null);
  const [selectedJobName, setSelectedJobName] = useState<string | null>(defaultJobName || null);
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [selectedVendorName, setSelectedVendorName] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [billNumber, setBillNumber] = useState("");
  const [dateOption, setDateOption] = useState("today");
  const [template, setTemplate] = useState("expense");
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: crypto.randomUUID(), description: "", amount: 0, tax: 0, gst: 0, total: 0 }
  ]);

  const [jobPickerOpen, setJobPickerOpen] = useState(false);
  const [vendorPickerOpen, setVendorPickerOpen] = useState(false);
  const [lineJobPickerOpen, setLineJobPickerOpen] = useState<string | null>(null);
  const [jobSearchQuery, setJobSearchQuery] = useState("");
  const [vendorSearchQuery, setVendorSearchQuery] = useState("");

  const { data: jobs = [], isLoading: isLoadingJobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
    enabled: open && (jobPickerOpen || lineJobPickerOpen !== null),
  });

  const { data: vendors = [], isLoading: isLoadingVendors } = useQuery<JobtreadVendorCached[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
    enabled: open && vendorPickerOpen,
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

  const filteredVendors = vendors.filter(vendor => {
    const query = vendorSearchQuery.toLowerCase();
    return vendor.name?.toLowerCase().includes(query);
  });

  const createExpenseMutation = useMutation({
    mutationFn: async (data: { status: string }) => {
      const formData = new FormData();
      if (selectedFile) {
        formData.append("file", selectedFile);
      }
      formData.append("jobId", selectedJobId || "");
      formData.append("jobName", selectedJobName || "");
      formData.append("vendorId", selectedVendorId || "");
      formData.append("vendorName", selectedVendorName || "");
      formData.append("description", description);
      formData.append("billNumber", billNumber);
      formData.append("dateOption", dateOption);
      formData.append("template", template);
      formData.append("status", data.status);
      formData.append("lineItems", JSON.stringify(lineItems));
      
      const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
      const gstTotal = lineItems.reduce((sum, item) => sum + item.gst, 0);
      const total = lineItems.reduce((sum, item) => sum + item.total, 0);
      formData.append("subtotal", subtotal.toString());
      formData.append("gst", gstTotal.toString());
      formData.append("total", total.toString());

      const response = await fetch("/api/expenses/manual", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to create expense");
      }

      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({
        title: variables.status === "draft" ? "Expense saved as draft" : 
               variables.status === "approved" ? "Expense approved" : "Payment recorded",
        description: "The expense has been saved successfully.",
      });
      handleClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = useCallback((file: File) => {
    if (file.type !== 'application/pdf' && !file.type.startsWith('image/')) {
      toast({
        title: "Invalid file type",
        description: "Please select a PDF or image file.",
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
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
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

  const handleRemoveFile = useCallback(() => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [previewUrl]);

  const handleClose = useCallback(() => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setSelectedJobId(defaultJobId || null);
    setSelectedJobName(defaultJobName || null);
    setSelectedVendorId(null);
    setSelectedVendorName(null);
    setDescription("");
    setBillNumber("");
    setDateOption("today");
    setTemplate("expense");
    setLineItems([{ id: crypto.randomUUID(), description: "", amount: 0, tax: 0, gst: 0, total: 0 }]);
    onOpenChange(false);
  }, [defaultJobId, defaultJobName, onOpenChange, previewUrl]);

  const addLineItem = useCallback(() => {
    setLineItems(prev => [...prev, {
      id: crypto.randomUUID(),
      description: "",
      amount: 0,
      tax: 0,
      gst: 0,
      total: 0,
    }]);
  }, []);

  const removeLineItem = useCallback((id: string) => {
    setLineItems(prev => prev.filter(item => item.id !== id));
  }, []);

  const updateLineItem = useCallback((id: string, field: keyof LineItem, value: string | number) => {
    setLineItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, [field]: value };
      if (field === 'amount') {
        const amount = Number(value) || 0;
        updated.gst = amount * 0.1;
        updated.total = amount + updated.gst;
      }
      return updated;
    }));
  }, []);

  const setLineItemJob = useCallback((itemId: string, jobId: string, jobName: string) => {
    setLineItems(prev => prev.map(item => 
      item.id === itemId ? { ...item, jobId, jobName } : item
    ));
    setLineJobPickerOpen(null);
  }, []);

  const subtotal = lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const taxTotal = lineItems.reduce((sum, item) => sum + (Number(item.tax) || 0), 0);
  const gstTotal = lineItems.reduce((sum, item) => sum + (Number(item.gst) || 0), 0);
  const total = lineItems.reduce((sum, item) => sum + (Number(item.total) || 0), 0);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
    }).format(amount);
  };

  const isValid = selectedJobId && selectedVendorId;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden p-0">
        <DialogHeader className="px-6 py-4 border-b bg-primary/5">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-primary font-semibold uppercase tracking-wide">
              Record Expense
            </DialogTitle>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleClose}
              data-testid="button-close-expense-dialog"
            >
              <X className="h-4 w-4 mr-1" />
              Close
            </Button>
          </div>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          <div className="w-2/5 border-r p-6 flex flex-col gap-4">
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-receipt"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                disabled
                data-testid="button-copy-receipt"
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy
              </Button>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".pdf,image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelect(file);
              }}
              data-testid="input-file-receipt"
            />

            <div
              className={cn(
                "flex-1 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-4 text-center transition-colors min-h-[300px]",
                isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/30",
                selectedFile && "bg-muted/30"
              )}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              data-testid="dropzone-receipt"
            >
              {selectedFile ? (
                <div className="p-4 text-center">
                  <p className="font-medium text-sm">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2"
                    onClick={handleRemoveFile}
                    data-testid="button-remove-file"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Remove
                  </Button>
                </div>
              ) : (
                <>
                  <Upload className="h-10 w-10 text-muted-foreground/50" />
                  <div>
                    <p className="font-medium">Drop receipt here</p>
                    <p className="text-sm text-muted-foreground">
                      Or use the "Upload" and "Copy" buttons
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="w-3/5 p-6 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Job*</Label>
                    <Button variant="ghost" size="sm" className="h-auto p-0 text-primary text-xs">
                      <Plus className="h-3 w-3 mr-1" />
                      Job
                    </Button>
                  </div>
                  <Popover open={jobPickerOpen} onOpenChange={setJobPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-between h-9"
                        data-testid="button-select-expense-job"
                      >
                        {selectedJobName ? (
                          <span className="truncate">{selectedJobName}</span>
                        ) : (
                          <span className="text-muted-foreground">Select a Job...</span>
                        )}
                        <ChevronDown className="h-4 w-4 ml-2 flex-shrink-0" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 p-0" align="start">
                      <Command shouldFilter={false}>
                        <CommandInput
                          placeholder="Search jobs..."
                          value={jobSearchQuery}
                          onValueChange={setJobSearchQuery}
                        />
                        <CommandList>
                          <CommandEmpty>
                            {isLoadingJobs ? "Loading..." : "No jobs found."}
                          </CommandEmpty>
                          <CommandGroup>
                            <ScrollArea className="h-[200px]">
                              {filteredJobs.slice(0, 50).map((job) => (
                                <CommandItem
                                  key={job.jobtreadId}
                                  value={job.jobtreadId}
                                  onSelect={() => {
                                    setSelectedJobId(job.jobtreadId);
                                    setSelectedJobName(job.name || job.number || "Unknown");
                                    setJobPickerOpen(false);
                                    setJobSearchQuery("");
                                  }}
                                  className="cursor-pointer"
                                >
                                  <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                                    <span className="font-medium truncate">{job.name || job.number}</span>
                                    <span className="text-xs text-muted-foreground truncate">
                                      {job.customerName}
                                    </span>
                                  </div>
                                  {selectedJobId === job.jobtreadId && (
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
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Vendor*</Label>
                <Popover open={vendorPickerOpen} onOpenChange={setVendorPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-between h-9"
                      data-testid="button-select-expense-vendor"
                    >
                      {selectedVendorName ? (
                        <span className="truncate">{selectedVendorName}</span>
                      ) : (
                        <span className="text-muted-foreground">Search...</span>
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
                      />
                      <CommandList>
                        <CommandEmpty>
                          {isLoadingVendors ? "Loading..." : "No vendors found."}
                        </CommandEmpty>
                        <CommandGroup>
                          <ScrollArea className="h-[200px]">
                            {filteredVendors.slice(0, 50).map((vendor) => (
                              <CommandItem
                                key={vendor.jobtreadId}
                                value={vendor.jobtreadId}
                                onSelect={() => {
                                  setSelectedVendorId(vendor.jobtreadId);
                                  setSelectedVendorName(vendor.name || "Unknown");
                                  setVendorPickerOpen(false);
                                  setVendorSearchQuery("");
                                }}
                                className="cursor-pointer"
                              >
                                <span className="truncate">{vendor.name}</span>
                                {selectedVendorId === vendor.jobtreadId && (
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

              <div className="space-y-2">
                <Label className="text-sm font-medium">Description</Label>
                <Textarea
                  placeholder="What was this receipt for?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="resize-none h-20"
                  data-testid="input-expense-description"
                />
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Item</Label>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-auto p-0 text-primary text-xs"
                    onClick={addLineItem}
                    data-testid="button-add-line-item"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Item
                  </Button>
                </div>

                <div className="space-y-2">
                  {lineItems.map((item, index) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <Popover 
                        open={lineJobPickerOpen === item.id} 
                        onOpenChange={(open) => setLineJobPickerOpen(open ? item.id : null)}
                      >
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-32 justify-between text-xs h-8"
                            data-testid={`button-line-job-${index}`}
                          >
                            {item.jobName ? (
                              <span className="truncate">{item.jobName}</span>
                            ) : (
                              <span className="text-muted-foreground">Optional</span>
                            )}
                            <ChevronDown className="h-3 w-3 ml-1" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-60 p-0" align="start">
                          <Command shouldFilter={false}>
                            <CommandInput placeholder="Search jobs..." />
                            <CommandList>
                              <CommandEmpty>No jobs found.</CommandEmpty>
                              <CommandGroup>
                                <ScrollArea className="h-[150px]">
                                  {jobs.slice(0, 30).map((job) => (
                                    <CommandItem
                                      key={job.jobtreadId}
                                      onSelect={() => setLineItemJob(item.id, job.jobtreadId, job.name || job.number || "Unknown")}
                                      className="cursor-pointer text-xs"
                                    >
                                      <span className="truncate">{job.name || job.number}</span>
                                      {item.jobId === job.jobtreadId && (
                                        <Check className="h-3 w-3 ml-auto text-primary" />
                                      )}
                                    </CommandItem>
                                  ))}
                                </ScrollArea>
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>

                      <div className="flex-1">
                        <Input
                          placeholder="Description"
                          value={item.description}
                          onChange={(e) => updateLineItem(item.id, 'description', e.target.value)}
                          className="h-8 text-sm"
                          data-testid={`input-line-description-${index}`}
                        />
                      </div>

                      <div className="w-24">
                        <Input
                          type="number"
                          placeholder="Amount"
                          value={item.amount || ""}
                          onChange={(e) => updateLineItem(item.id, 'amount', e.target.value)}
                          className="h-8 text-sm text-right"
                          data-testid={`input-line-amount-${index}`}
                        />
                      </div>

                      {lineItems.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => removeLineItem(item.id)}
                          data-testid={`button-remove-line-${index}`}
                        >
                          <Trash2 className="h-3 w-3 text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-1 text-sm pt-2">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax</span>
                    <span>{formatCurrency(taxTotal) || "Tax"}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST</span>
                    <span>{formatCurrency(gstTotal) || "GST"}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span>Total</span>
                    <span>{formatCurrency(total)}</span>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label className="text-sm font-medium">Document Template</Label>
                <Select value={template} onValueChange={setTemplate}>
                  <SelectTrigger data-testid="select-template">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {templateOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Vendor's Bill Number</Label>
                <Input
                  placeholder=""
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  className="h-9"
                  data-testid="input-bill-number"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Date</Label>
                <Select value={dateOption} onValueChange={setDateOption}>
                  <SelectTrigger data-testid="select-date">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {dateOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t bg-muted/30">
          <Button variant="ghost" onClick={handleClose} data-testid="button-cancel-expense">
            <X className="h-4 w-4 mr-2" />
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => createExpenseMutation.mutate({ status: "draft" })}
              disabled={!isValid || createExpenseMutation.isPending}
              data-testid="button-save-draft"
            >
              <Check className="h-4 w-4 mr-2" />
              Save as Draft
            </Button>
            <Button
              variant="secondary"
              onClick={() => createExpenseMutation.mutate({ status: "approved" })}
              disabled={!isValid || createExpenseMutation.isPending}
              data-testid="button-approve-payment"
            >
              <DollarSign className="h-4 w-4 mr-2" />
              Approve for Payment
            </Button>
            <Button
              className="bg-primary"
              onClick={() => createExpenseMutation.mutate({ status: "paid" })}
              disabled={!isValid || createExpenseMutation.isPending}
              data-testid="button-record-payment"
            >
              <DollarSign className="h-4 w-4 mr-2" />
              Record Payment
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
