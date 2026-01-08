import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfidenceBadge } from "./confidence-badge";
import { RiskFlags } from "./risk-flags";
import { SiXero } from "react-icons/si";
import {
  Building2,
  Mail,
  FileText,
  Calendar,
  DollarSign,
  Briefcase,
  Clock,
  Check,
  X,
  CheckCircle2,
  Circle,
  Download,
  Loader2,
  Paperclip,
  Upload,
  Trash2,
  Split,
  Plus,
  Percent,
  PackagePlus,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ProcessedEmail, InvoiceAttachment, InvoiceSplit, JobtreadJob } from "@shared/schema";

interface InvoiceDetailDialogProps {
  email: ProcessedEmail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
  isLoading?: boolean;
}

export function InvoiceDetailDialog({
  email,
  open,
  onOpenChange,
  onApprove,
  onReject,
  isLoading,
}: InvoiceDetailDialogProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<number | null>(null);
  const [showSplitForm, setShowSplitForm] = useState(false);
  const [splitRows, setSplitRows] = useState<Array<{
    jobId: string;
    jobName: string;
    amount: string;
    percentage: string;
    notes: string;
  }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  
  // Fetch additional attachments for this invoice
  const { data: attachments = [], refetch: refetchAttachments } = useQuery<InvoiceAttachment[]>({
    queryKey: ['/api/emails', email?.id, 'attachments'],
    enabled: !!email?.id && open,
  });

  // Fetch existing splits for this invoice
  const { data: existingSplits = [], refetch: refetchSplits } = useQuery<InvoiceSplit[]>({
    queryKey: ['/api/emails', email?.id, 'splits'],
    enabled: !!email?.id && open,
  });

  // Fetch cached jobs for the job selector
  const { data: cachedJobs = [] } = useQuery<JobtreadJob[]>({
    queryKey: ['/api/jobtread/cached-jobs'],
    enabled: open,
  });

  // Initialize split rows from existing splits when they load
  useEffect(() => {
    if (existingSplits.length > 0 && splitRows.length === 0) {
      setSplitRows(existingSplits.map(s => ({
        jobId: s.jobId,
        jobName: s.jobName,
        amount: s.amount.toString(),
        percentage: s.percentage?.toString() || '',
        notes: s.notes || '',
      })));
    }
  }, [existingSplits]);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setShowSplitForm(false);
      setSplitRows([]);
    }
  }, [open]);

  // Save splits mutation
  const saveSplitsMutation = useMutation({
    mutationFn: async (splits: Array<{ jobId: string; jobName: string; amount: number; percentage?: number; notes?: string }>) => {
      await apiRequest('POST', `/api/emails/${email!.id}/splits`, { splits });
    },
    onSuccess: () => {
      toast({ title: "Invoice split saved", description: "Invoice has been split across jobs" });
      refetchSplits();
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
      setShowSplitForm(false);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to save splits", description: error.message, variant: "destructive" });
    },
  });

  // Clear splits mutation
  const clearSplitsMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/emails/${email!.id}/splits`);
    },
    onSuccess: () => {
      toast({ title: "Splits cleared", description: "Invoice is no longer split" });
      refetchSplits();
      queryClient.invalidateQueries({ queryKey: ['/api/emails'] });
      setSplitRows([]);
      setShowSplitForm(false);
    },
    onError: () => {
      toast({ title: "Failed to clear splits", variant: "destructive" });
    },
  });

  // Add line items to material catalog mutation
  const addToCatalogMutation = useMutation({
    mutationFn: async (items: Array<{ description: string; amount: number; category?: string }>) => {
      const vendorName = email?.vendorName || "Unknown Vendor";
      await apiRequest('POST', '/api/materials/from-invoice', { 
        items, 
        vendorName,
        invoiceNumber: email?.invoiceNumber,
        invoiceId: email?.id
      });
    },
    onSuccess: (_, variables) => {
      toast({ 
        title: "Added to Catalog", 
        description: `${variables.length} item(s) added to material catalog under ${email?.vendorName || "Unknown Vendor"}` 
      });
      queryClient.invalidateQueries({ queryKey: ['/api/materials'] });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to add to catalog", description: error.message, variant: "destructive" });
    },
  });

  const addSplitRow = () => {
    setSplitRows([...splitRows, { jobId: '', jobName: '', amount: '', percentage: '', notes: '' }]);
  };

  const removeSplitRow = (index: number) => {
    setSplitRows(splitRows.filter((_, i) => i !== index));
  };

  const updateSplitRow = (index: number, field: string, value: string) => {
    const newRows = [...splitRows];
    newRows[index] = { ...newRows[index], [field]: value };
    
    // Auto-calculate percentage when amount changes
    if (field === 'amount' && email?.total) {
      const amount = parseFloat(value) || 0;
      const percentage = (amount / email.total) * 100;
      newRows[index].percentage = percentage.toFixed(2);
    }
    
    // Auto-calculate amount when percentage changes
    if (field === 'percentage' && email?.total) {
      const percentage = parseFloat(value) || 0;
      const amount = (percentage / 100) * email.total;
      newRows[index].amount = amount.toFixed(2);
    }
    
    // Update job name when job is selected
    if (field === 'jobId') {
      const job = cachedJobs.find(j => j.jobtreadId === value);
      if (job) {
        newRows[index].jobName = job.name;
      }
    }
    
    setSplitRows(newRows);
  };

  const handleSaveSplits = () => {
    const validSplits = splitRows
      .filter(r => r.jobId && r.amount)
      .map(r => ({
        jobId: r.jobId,
        jobName: r.jobName,
        amount: parseFloat(r.amount),
        percentage: r.percentage ? parseFloat(r.percentage) : undefined,
        notes: r.notes || undefined,
      }));

    if (validSplits.length < 2) {
      toast({ title: "At least 2 jobs required", description: "A split must have at least 2 job allocations", variant: "destructive" });
      return;
    }

    const totalAmount = validSplits.reduce((sum, s) => sum + s.amount, 0);
    const invoiceTotal = email?.total || 0;
    const tolerance = 0.01;
    
    if (Math.abs(totalAmount - invoiceTotal) > tolerance) {
      toast({ 
        title: "Amounts don't match", 
        description: `Split amounts ($${totalAmount.toFixed(2)}) must equal invoice total ($${invoiceTotal.toFixed(2)})`, 
        variant: "destructive" 
      });
      return;
    }

    saveSplitsMutation.mutate(validSplits);
  };

  const getSplitsTotal = () => {
    return splitRows.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
  };

  const getRemainingAmount = () => {
    return (email?.total || 0) - getSplitsTotal();
  };

  // Upload attachment mutation
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch(`/api/emails/${email!.id}/attachments`, {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "File uploaded", description: "Attachment added successfully" });
      refetchAttachments();
      queryClient.invalidateQueries({ queryKey: ['/api/emails', email?.id, 'attachments'] });
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  // Delete attachment mutation
  const deleteMutation = useMutation({
    mutationFn: async (attachmentId: number) => {
      await apiRequest('DELETE', `/api/attachments/${attachmentId}`);
    },
    onSuccess: () => {
      toast({ title: "Attachment deleted" });
      refetchAttachments();
      queryClient.invalidateQueries({ queryKey: ['/api/emails', email?.id, 'attachments'] });
    },
    onError: () => {
      toast({ title: "Delete failed", description: "Could not delete attachment", variant: "destructive" });
    },
  });

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploading(true);
      try {
        await uploadMutation.mutateAsync(file);
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    }
  };

  const handleDownloadAdditionalAttachment = async (attachment: InvoiceAttachment) => {
    setDownloadingAttachmentId(attachment.id);
    try {
      const response = await fetch(`/api/attachments/${attachment.id}/download`);
      if (!response.ok) throw new Error("Failed to get download URL");
      
      const { url, fileName } = await response.json();
      
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName || attachment.fileName;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Download failed:", error);
      toast({ title: "Download failed", variant: "destructive" });
    } finally {
      setDownloadingAttachmentId(null);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };
  
  if (!email) return null;
  
  const handleDownloadAttachment = async () => {
    if (!email.attachmentPath) return;
    
    setIsDownloading(true);
    try {
      // Use direct streaming endpoint - opens PDF in new tab
      const downloadUrl = `/api/emails/${email.id}/attachment`;
      window.open(downloadUrl, "_blank");
    } catch (error) {
      console.error("Download failed:", error);
      toast({ title: "Failed to open attachment", variant: "destructive" });
    } finally {
      setIsDownloading(false);
    }
  };

  const formatCurrency = (amount: number | null, currency: string = "AUD") => {
    if (amount === null) return "N/A";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency,
    }).format(amount);
  };

  const formatDate = (dateStr: string | null) => {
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

  const statusColors: Record<string, string> = {
    pending: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
    draft: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    approved: "bg-green-500/10 text-green-700 dark:text-green-400",
    rejected: "bg-red-500/10 text-red-700 dark:text-red-400",
  };

  const lineItems = email.lineItems as Array<{
    description: string;
    amount: number;
    category?: string;
  }> | null;

  const isPending = email.status === "pending" || email.status === "draft";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="text-xl" data-testid="dialog-title">
                Invoice Details
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {email.subject}
              </p>
            </div>
            <Badge className={statusColors[email.status] || ""}>
              {email.status.charAt(0).toUpperCase() + email.status.slice(1)}
            </Badge>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 -mx-6 px-6">
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <Building2 className="h-4 w-4" />
                    Vendor Information
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold" data-testid="detail-vendor-name">
                      {email.vendorName || "Unknown Vendor"}
                    </p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                      <Mail className="h-3 w-3" />
                      {email.vendorEmail || email.fromEmail}
                    </p>
                    {email.vendorConfidence !== null && (
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-muted-foreground">Confidence:</span>
                        <ConfidenceBadge confidence={email.vendorConfidence} size="sm" />
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <Briefcase className="h-4 w-4" />
                    Job Match
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold" data-testid="detail-job-name">
                      {email.jobName || "No job matched"}
                    </p>
                    {email.jobId && (
                      <p className="text-sm font-mono text-muted-foreground">{email.jobId}</p>
                    )}
                    {email.jobMatchReason && (
                      <p className="text-sm text-muted-foreground italic">{email.jobMatchReason}</p>
                    )}
                    {email.jobConfidence !== null && (
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-muted-foreground">Confidence:</span>
                        <ConfidenceBadge confidence={email.jobConfidence} size="sm" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <FileText className="h-4 w-4" />
                    Invoice Information
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Invoice #</p>
                      <p className="font-mono font-medium" data-testid="detail-invoice-number">
                        {email.invoiceNumber || "N/A"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Date</p>
                      <p className="font-mono" data-testid="detail-invoice-date">
                        {formatDate(email.invoiceDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Due Date</p>
                      <p className="font-mono flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(email.dueDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Currency</p>
                      <p className="font-mono">{email.currency || "AUD"}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <DollarSign className="h-4 w-4" />
                    Amounts
                  </div>
                  <div className="space-y-2 bg-muted/30 rounded-md p-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-mono">{formatCurrency(email.subtotal, email.currency || "AUD")}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">GST</span>
                      <span className="font-mono">{formatCurrency(email.gst, email.currency || "AUD")}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-semibold">
                      <span>Total</span>
                      <span className="font-mono text-lg" data-testid="detail-total">
                        {formatCurrency(email.total, email.currency || "AUD")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <Separator />
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Split className="h-4 w-4" />
                  Split Invoice
                  {email.isSplit && (
                    <Badge variant="secondary" className="text-xs">Split Active</Badge>
                  )}
                </div>
                {!showSplitForm && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowSplitForm(true);
                      if (splitRows.length === 0) {
                        setSplitRows([
                          { jobId: '', jobName: '', amount: '', percentage: '', notes: '' },
                          { jobId: '', jobName: '', amount: '', percentage: '', notes: '' },
                        ]);
                      }
                    }}
                    data-testid="button-split-invoice"
                  >
                    <Split className="h-4 w-4 mr-2" />
                    {existingSplits.length > 0 ? 'Edit Split' : 'Split Invoice'}
                  </Button>
                )}
              </div>

              {existingSplits.length > 0 && !showSplitForm && (
                <div className="space-y-2">
                  {existingSplits.map((split, index) => (
                    <div
                      key={split.id}
                      className="flex items-center justify-between gap-3 p-3 bg-muted/30 rounded-md"
                      data-testid={`split-item-${index}`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{split.jobName}</p>
                        {split.notes && (
                          <p className="text-xs text-muted-foreground truncate">{split.notes}</p>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-mono font-medium">
                          {formatCurrency(split.amount, email.currency || "AUD")}
                        </p>
                        {split.percentage && (
                          <p className="text-xs text-muted-foreground">{split.percentage.toFixed(1)}%</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {showSplitForm && (
                <div className="space-y-3">
                  <div className="text-xs text-muted-foreground mb-2">
                    Allocate the invoice total across multiple jobs. Amounts must add up to {formatCurrency(email.total, email.currency || "AUD")}.
                  </div>
                  
                  {splitRows.map((row, index) => (
                    <div key={index} className="grid grid-cols-12 gap-2 items-end" data-testid={`split-row-${index}`}>
                      <div className="col-span-5">
                        <Label className="text-xs">Job</Label>
                        <Select
                          value={row.jobId}
                          onValueChange={(value) => updateSplitRow(index, 'jobId', value)}
                        >
                          <SelectTrigger data-testid={`select-split-job-${index}`}>
                            <SelectValue placeholder="Select job..." />
                          </SelectTrigger>
                          <SelectContent>
                            {cachedJobs.map((job) => (
                              <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                                {job.name} {job.number && `(${job.number})`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-3">
                        <Label className="text-xs">Amount</Label>
                        <div className="relative">
                          <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={row.amount}
                            onChange={(e) => updateSplitRow(index, 'amount', e.target.value)}
                            className="pl-7 font-mono"
                            data-testid={`input-split-amount-${index}`}
                          />
                        </div>
                      </div>
                      <div className="col-span-2">
                        <Label className="text-xs">%</Label>
                        <div className="relative">
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            placeholder="0"
                            value={row.percentage}
                            onChange={(e) => updateSplitRow(index, 'percentage', e.target.value)}
                            className="pr-6 font-mono"
                            data-testid={`input-split-percentage-${index}`}
                          />
                          <Percent className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                        </div>
                      </div>
                      <div className="col-span-2 flex justify-end">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeSplitRow(index)}
                          disabled={splitRows.length <= 2}
                          data-testid={`button-remove-split-${index}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addSplitRow}
                    className="w-full"
                    data-testid="button-add-split-row"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Job
                  </Button>

                  <div className="flex justify-between items-center p-3 bg-muted/30 rounded-md">
                    <div>
                      <p className="text-sm text-muted-foreground">Split Total</p>
                      <p className="text-xs text-muted-foreground">
                        Remaining: {formatCurrency(getRemainingAmount(), email.currency || "AUD")}
                      </p>
                    </div>
                    <p className={`font-mono font-semibold ${Math.abs(getRemainingAmount()) < 0.01 ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
                      {formatCurrency(getSplitsTotal(), email.currency || "AUD")}
                    </p>
                  </div>

                  <div className="flex gap-2 justify-end">
                    {existingSplits.length > 0 && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => clearSplitsMutation.mutate()}
                        disabled={clearSplitsMutation.isPending}
                        data-testid="button-clear-splits"
                      >
                        {clearSplitsMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4 mr-2" />
                        )}
                        Remove Split
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setShowSplitForm(false);
                        if (existingSplits.length > 0) {
                          setSplitRows(existingSplits.map(s => ({
                            jobId: s.jobId,
                            jobName: s.jobName,
                            amount: s.amount.toString(),
                            percentage: s.percentage?.toString() || '',
                            notes: s.notes || '',
                          })));
                        } else {
                          setSplitRows([]);
                        }
                      }}
                      data-testid="button-cancel-split"
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSaveSplits}
                      disabled={saveSplitsMutation.isPending}
                      data-testid="button-save-splits"
                    >
                      {saveSplitsMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4 mr-2" />
                      )}
                      Save Split
                    </Button>
                  </div>
                </div>
              )}

              {existingSplits.length === 0 && !showSplitForm && (
                <p className="text-sm text-muted-foreground italic">
                  Invoice is assigned to a single job. Click "Split Invoice" to allocate across multiple jobs.
                </p>
              )}
            </div>

            {lineItems && lineItems.length > 0 && (
              <>
                <Separator />
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="text-sm font-medium text-muted-foreground">
                      Line Items ({lineItems.length})
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addToCatalogMutation.mutate(lineItems)}
                      disabled={addToCatalogMutation.isPending}
                      data-testid="button-add-to-catalog"
                    >
                      {addToCatalogMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <PackagePlus className="h-4 w-4 mr-2" />
                      )}
                      Add to Catalog
                    </Button>
                  </div>
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-3 font-medium">Description</th>
                          <th className="text-left p-3 font-medium">Category</th>
                          <th className="text-right p-3 font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lineItems.map((item, index) => (
                          <tr key={index} className="border-t" data-testid={`line-item-${index}`}>
                            <td className="p-3">{item.description}</td>
                            <td className="p-3">
                              {item.category && (
                                <Badge variant="secondary" className="text-xs">
                                  {item.category}
                                </Badge>
                              )}
                            </td>
                            <td className="p-3 text-right font-mono">
                              {formatCurrency(item.amount, email.currency || "AUD")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {email.riskFlags && email.riskFlags.length > 0 && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-2">Risk Flags</div>
                  <RiskFlags flags={email.riskFlags} />
                </div>
              </>
            )}

            {email.aiSummary && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-2">AI Summary</div>
                  <p className="text-sm text-muted-foreground bg-muted/30 rounded-md p-3 italic">
                    {email.aiSummary}
                  </p>
                </div>
              </>
            )}

            {email.attachmentPath && (
              <>
                <Separator />
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <FileText className="h-4 w-4" />
                    Original Invoice
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadAttachment}
                    disabled={isDownloading}
                    data-testid="button-download-attachment"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4 mr-2" />
                    )}
                    {email.attachmentName || "Download PDF"}
                  </Button>
                </div>
              </>
            )}

            <Separator />
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Paperclip className="h-4 w-4" />
                  Additional Attachments
                </div>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileSelect}
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.doc,.docx,.xls,.xlsx,.txt,.csv"
                    data-testid="input-attachment-file"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    data-testid="button-attach-file"
                  >
                    {isUploading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    Attach File
                  </Button>
                </div>
              </div>
              {attachments.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No additional attachments</p>
              ) : (
                <div className="space-y-2">
                  {attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="flex items-center justify-between gap-3 p-2 bg-muted/30 rounded-md"
                      data-testid={`attachment-item-${attachment.id}`}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <FileText className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{attachment.fileName}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatFileSize(attachment.fileSize)} • {attachment.fileType.split('/')[1]?.toUpperCase() || attachment.fileType}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDownloadAdditionalAttachment(attachment)}
                          disabled={downloadingAttachmentId === attachment.id}
                          data-testid={`button-download-attachment-${attachment.id}`}
                        >
                          {downloadingAttachmentId === attachment.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteMutation.mutate(attachment.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-attachment-${attachment.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {email.status === "approved" && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-3">Sync Status</div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-md">
                      <Briefcase className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">CrewIQ</p>
                        <p className="text-xs text-muted-foreground">
                          {(email as Record<string, unknown>).jobtreadSynced ? "Synced" : "Pending"}
                        </p>
                      </div>
                      {(email as Record<string, unknown>).jobtreadSynced ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-md">
                      <SiXero className="h-5 w-5 text-[#13B5EA]" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">Xero</p>
                        <p className="text-xs text-muted-foreground">
                          {(email as Record<string, unknown>).xeroSynced ? "Synced" : "Pending"}
                        </p>
                      </div>
                      {(email as Record<string, unknown>).xeroSynced ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            <Separator />

            <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
              <span>Overall Confidence</span>
              <ConfidenceBadge confidence={email.overallConfidence || 0} />
            </div>
          </div>
        </ScrollArea>

        {isPending && (
          <DialogFooter className="gap-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              data-testid="button-dialog-close"
            >
              Close
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onReject?.(email.id);
                onOpenChange(false);
              }}
              disabled={isLoading}
              data-testid="button-dialog-reject"
            >
              <X className="h-4 w-4 mr-1.5" />
              Reject
            </Button>
            <Button
              onClick={() => {
                onApprove?.(email.id);
                onOpenChange(false);
              }}
              disabled={isLoading}
              data-testid="button-dialog-approve"
            >
              <Check className="h-4 w-4 mr-1.5" />
              Approve
            </Button>
          </DialogFooter>
        )}

        {!isPending && (
          <DialogFooter className="pt-4 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
