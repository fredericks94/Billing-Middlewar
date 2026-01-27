import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ConfidenceBadge } from "./confidence-badge";
import { RiskFlags } from "./risk-flags";
import { FieldWithConfidence } from "./field-confidence-indicator";
import { Check, X, Eye, Building2, Briefcase, FileText, Calendar, DollarSign, Pencil, MessageSquareWarning, Copy, Clock, AlertTriangle, History, CreditCard, RefreshCw, CheckCircle2, CalendarClock, ExternalLink, XCircle, Trash2, Plus, Loader2 } from "lucide-react";
import { differenceInDays } from "date-fns";
import { SiXero } from "react-icons/si";
import type { ProcessedEmail, ApprovalAction, JobtreadJob } from "@shared/schema";
import { cn } from "@/lib/utils";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getDueDateInfo } from "@/lib/due-date-utils";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface XeroResponseData {
  invoiceId?: string;
  InvoiceID?: string;
  paymentSyncedToJobtread?: boolean;
  paymentSyncedAt?: string;
  paidDate?: string;
  amountPaid?: number;
  status?: string;
  Status?: string;
}

interface JobtreadResponseData {
  billId?: string;
  success?: boolean;
  paymentSyncedToXero?: boolean;
  paymentSyncedAt?: string;
  paidDate?: string;
  amountPaid?: number;
  isPaid?: boolean;
}

interface InvoiceReviewCardProps {
  email: ProcessedEmail;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
  onView?: (id: number) => void;
  onEdit?: (id: number) => void;
  onFeedback?: (id: number) => void;
  onSyncPayment?: (id: number) => void;
  onViewOriginal?: (id: number) => void;
  isLoading?: boolean;
}

export function InvoiceReviewCard({ email, onApprove, onReject, onView, onEdit, onFeedback, onSyncPayment, onViewOriginal, isLoading }: InvoiceReviewCardProps) {
  const [jobPickerOpen, setJobPickerOpen] = useState(false);
  const [jobSearchQuery, setJobSearchQuery] = useState("");

  const { data: approvalHistory } = useQuery<ApprovalAction[]>({
    queryKey: ["/api/emails", email.id, "approval-history"],
    enabled: email.status === "approved" || email.status === "rejected" || email.status === "escalated",
  });

  const { data: originalInvoice } = useQuery<ProcessedEmail>({
    queryKey: ["/api/emails", email.id, "original-invoice"],
    enabled: !!(email.isDuplicate || email.duplicateOfId),
  });

  const { data: jobs = [], isLoading: isLoadingJobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
    enabled: jobPickerOpen,
  });

  const assignJobMutation = useMutation({
    mutationFn: async ({ jobId, jobName }: { jobId: string; jobName: string }) => {
      const response = await apiRequest("PATCH", `/api/emails/${email.id}`, { jobId, jobName });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      setJobPickerOpen(false);
      setJobSearchQuery("");
    },
  });

  const dismissDuplicateMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/emails/${id}/dismiss-duplicate`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
    },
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

  const fieldConfidences = email.fieldConfidences as Record<string, number> | null | undefined;
  
  const xeroResponse = email.xeroResponse as XeroResponseData | null;
  const jobtreadResponse = email.jobtreadResponse as JobtreadResponseData | null;
  
  const isPaid = xeroResponse?.status === "PAID" || 
                 xeroResponse?.Status === "PAID" || 
                 jobtreadResponse?.isPaid === true ||
                 (xeroResponse?.amountPaid && xeroResponse.amountPaid > 0);
  
  const paidDate = xeroResponse?.paidDate || jobtreadResponse?.paidDate;
  
  const isPaymentSyncedToJobtread = xeroResponse?.paymentSyncedToJobtread === true;
  const isPaymentSyncedToXero = jobtreadResponse?.paymentSyncedToXero === true;
  
  const showPaymentSection = email.status === "approved" && (email.xeroSynced || email.jobtreadSynced);

  return (
    <Card 
      className="invoice-card-premium shadow-premium card-lift hover-glow-primary transition-all duration-200"
      data-testid={`invoice-card-${email.id}`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <div className="h-7 w-7 rounded-md icon-gradient-primary flex items-center justify-center flex-shrink-0">
                <Building2 className="h-4 w-4 text-white" />
              </div>
              <FieldWithConfidence
                value={email.vendorName || "Unknown Vendor"}
                confidence={fieldConfidences?.vendor ?? email.vendorConfidence}
                fieldName="Vendor"
                className="font-bold text-lg truncate"
                testId="text-vendor-name"
              />
              {email.status === "pending" && (
                <Badge className="badge-gradient-warning text-xs">
                  <Clock className="h-3 w-3 mr-1" />
                  Pending
                </Badge>
              )}
              {email.status === "approved" && (
                <Badge className="badge-gradient-success text-xs">
                  Approved
                </Badge>
              )}
              {email.status === "rejected" && (
                <>
                  <Badge className="badge-gradient-destructive text-xs">
                    Rejected
                  </Badge>
                  {email.rejectedAt && (() => {
                    const rejectedDate = new Date(email.rejectedAt);
                    const deletionDate = new Date(rejectedDate);
                    deletionDate.setDate(deletionDate.getDate() + 30);
                    const daysRemaining = Math.max(0, differenceInDays(deletionDate, new Date()));
                    return (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "text-xs gap-1",
                              daysRemaining <= 7 
                                ? "border-red-300 text-red-600 dark:border-red-700 dark:text-red-400" 
                                : "border-muted-foreground/30 text-muted-foreground"
                            )}
                          >
                            <Trash2 className="h-3 w-3" />
                            {daysRemaining}d
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Auto-deletes in {daysRemaining} day{daysRemaining !== 1 ? 's' : ''}</p>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })()}
                </>
              )}
              {email.status === "draft" && (
                <Badge className="badge-gradient-primary text-xs">
                  Draft
                </Badge>
              )}
              {email.status === "escalated" && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge className="badge-gradient-warning text-xs">
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      Over Limit
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>This invoice exceeds your approval limit. Needs approval from someone with higher authority.</p>
                  </TooltipContent>
                </Tooltip>
              )}
              {(email.isDuplicate || email.duplicateGroupId || email.duplicateOfId) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge 
                      className="badge-gradient-warning text-xs cursor-pointer"
                      data-testid={`badge-duplicate-${email.id}`}
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Possible Duplicate
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-sm">
                      {originalInvoice 
                        ? `Matches invoice #${originalInvoice.invoiceNumber || originalInvoice.id} from ${originalInvoice.vendorName || 'Unknown'}`
                        : "This invoice may be a duplicate of another invoice"}
                    </p>
                  </TooltipContent>
                </Tooltip>
              )}
              {(() => {
                const dueDateInfo = getDueDateInfo(email.dueDate);
                if (dueDateInfo.status === "overdue") {
                  return (
                    <Badge 
                      className="badge-gradient-destructive text-xs"
                      data-testid={`badge-due-status-${email.id}`}
                    >
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      {dueDateInfo.label}
                    </Badge>
                  );
                } else if (dueDateInfo.status === "due-soon") {
                  return (
                    <Badge 
                      className="badge-gradient-warning text-xs"
                      data-testid={`badge-due-status-${email.id}`}
                    >
                      <CalendarClock className="h-3 w-3 mr-1" />
                      {dueDateInfo.label}
                    </Badge>
                  );
                }
                return null;
              })()}
            </div>
            <p className="text-sm text-muted-foreground truncate">{email.vendorEmail || email.fromEmail}</p>
          </div>
          <ConfidenceBadge confidence={email.overallConfidence || 0} />
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <FileText className="h-3 w-3" />
              Invoice #
            </div>
            <FieldWithConfidence
              value={email.invoiceNumber}
              confidence={fieldConfidences?.invoiceNumber}
              fieldName="Invoice Number"
              className="font-mono text-sm font-medium"
              testId="text-invoice-number"
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Calendar className="h-3 w-3" />
              Date
            </div>
            <FieldWithConfidence
              value={formatDate(email.invoiceDate)}
              confidence={fieldConfidences?.invoiceDate}
              fieldName="Invoice Date"
              className="font-mono text-sm"
              testId="text-invoice-date"
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <DollarSign className="h-3 w-3" />
              Total
            </div>
            <FieldWithConfidence
              value={formatCurrency(email.total, email.currency || "AUD")}
              confidence={fieldConfidences?.total}
              fieldName="Total Amount"
              className="amount-premium kpi-value text-gradient-primary"
              testId="text-invoice-total"
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Briefcase className="h-3 w-3" />
              Job Match
            </div>
            {email.status !== "approved" && email.status !== "rejected" && (
              <Popover open={jobPickerOpen} onOpenChange={setJobPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    data-testid="button-quick-assign-job"
                  >
                    {email.jobId ? (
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
                                assignJobMutation.mutate({
                                  jobId: job.jobtreadId,
                                  jobName: job.name || job.number || "Unknown Job",
                                });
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
                              {assignJobMutation.isPending && assignJobMutation.variables?.jobId === job.jobtreadId && (
                                <Loader2 className="h-4 w-4 animate-spin ml-2" />
                              )}
                            </CommandItem>
                          ))}
                        </ScrollArea>
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate" data-testid="text-job-name">
                {email.jobName || "No job matched"}
              </p>
              {email.jobMatchReason && (
                <p className="text-xs text-muted-foreground truncate">{email.jobMatchReason}</p>
              )}
              {!email.jobId && email.extractedJobAddress && (
                <p className="text-xs text-amber-600 dark:text-amber-400 truncate mt-1" data-testid="text-extracted-address">
                  Address from invoice: {email.extractedJobAddress}
                </p>
              )}
            </div>
            {email.jobConfidence !== null && (
              <ConfidenceBadge confidence={email.jobConfidence} showLabel={false} size="sm" />
            )}
          </div>
        </div>

        {email.lineItems && (email.lineItems as Array<{ description: string; amount: number; quantity?: number; unitPrice?: number; category?: string }>).length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Line Items ({(email.lineItems as Array<{ description: string; amount: number; quantity?: number; unitPrice?: number; category?: string }>).length})
              </p>
              <div className="space-y-1.5">
                {(email.lineItems as Array<{ description: string; amount: number; quantity?: number; unitPrice?: number; category?: string }>).slice(0, 3).map((item, index) => (
                  <div key={index} className="flex items-center justify-between gap-2 text-sm py-1.5 table-row-premium rounded-sm px-2 -mx-2" data-testid={`card-line-item-${index}`}>
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-muted-foreground flex-shrink-0 font-mono text-xs min-w-[3rem]">
                        {item.quantity || 1} x
                      </span>
                      <span className="truncate">{item.description}</span>
                      {item.category && (
                        <Badge variant="secondary" className="text-xs flex-shrink-0">
                          {item.category}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {item.unitPrice && item.quantity && item.quantity > 1 && (
                        <span className="text-muted-foreground text-xs font-mono">
                          @{formatCurrency(item.unitPrice, email.currency || "AUD")}
                        </span>
                      )}
                      <span className="font-mono text-sm kpi-value">
                        {formatCurrency(item.amount, email.currency || "AUD")}
                      </span>
                    </div>
                  </div>
                ))}
                {(email.lineItems as Array<{ description: string; amount: number; quantity?: number; unitPrice?: number; category?: string }>).length > 3 && (
                  <p className="text-xs text-muted-foreground">
                    +{(email.lineItems as Array<{ description: string; amount: number; quantity?: number; unitPrice?: number; category?: string }>).length - 3} more items
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        {email.riskFlags && email.riskFlags.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Risk Flags</p>
              <RiskFlags flags={email.riskFlags} />
            </div>
          </>
        )}

        {(email.isDuplicate || email.duplicateGroupId || email.duplicateOfId) && (
          <>
            <Separator />
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-3 w-3" />
                Duplicate Warning
              </div>
              <div className="p-3 rounded-md bg-amber-500/5 border border-amber-500/20">
                <p className="text-sm text-amber-700 dark:text-amber-400 mb-3">
                  This invoice appears to be a duplicate. Please verify before approving.
                </p>
                {originalInvoice && (
                  <div className="text-xs text-muted-foreground mb-3 p-3 rounded-md bg-background/50 border border-border/50">
                    <p className="font-medium mb-2 text-foreground">Original Invoice:</p>
                    <div className="space-y-1">
                      <p>Vendor: <span className="text-foreground">{originalInvoice.vendorName || "Unknown"}</span></p>
                      <p>Invoice #: <span className="font-mono text-foreground">{originalInvoice.invoiceNumber || "N/A"}</span></p>
                      <p>Total: <span className="font-semibold kpi-value text-foreground">{new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(originalInvoice.total || 0)}</span></p>
                      <p>Status: <span className="capitalize text-foreground">{originalInvoice.status}</span></p>
                    </div>
                  </div>
                )}
                <div className="flex gap-2 flex-wrap">
                  {(email.duplicateOfId || originalInvoice) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onViewOriginal?.(email.duplicateOfId || originalInvoice?.id || 0)}
                      disabled={isLoading || dismissDuplicateMutation.isPending}
                      data-testid={`button-view-original-${email.id}`}
                    >
                      <ExternalLink className="h-4 w-4 mr-1.5" />
                      View Original
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => dismissDuplicateMutation.mutate(email.id)}
                    disabled={isLoading || dismissDuplicateMutation.isPending}
                    data-testid={`button-dismiss-duplicate-${email.id}`}
                  >
                    <XCircle className="h-4 w-4 mr-1.5" />
                    Not a Duplicate
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}

        {email.aiSummary && (
          <>
            <Separator />
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">AI Summary</p>
              <p className="text-sm text-muted-foreground italic" data-testid="text-ai-summary">
                {email.aiSummary}
              </p>
            </div>
          </>
        )}

        {showPaymentSection && (
          <>
            <Separator />
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <CreditCard className="h-3 w-3" />
                Payment Status
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <Badge 
                    className={cn(
                      "text-xs",
                      isPaid 
                        ? "bg-green-500/10 text-green-700 dark:text-green-400" 
                        : "bg-muted text-muted-foreground"
                    )}
                    data-testid={`badge-payment-status-${email.id}`}
                  >
                    {isPaid ? (
                      <>
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Paid
                      </>
                    ) : "Unpaid"}
                  </Badge>
                  {paidDate && (
                    <span className="text-xs text-muted-foreground" data-testid={`text-paid-date-${email.id}`}>
                      {formatDate(paidDate)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {email.xeroSynced && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div 
                          className={cn(
                            "flex items-center gap-1 text-xs",
                            isPaymentSyncedToJobtread 
                              ? "text-green-600 dark:text-green-400" 
                              : "text-muted-foreground"
                          )}
                          data-testid={`status-xero-payment-sync-${email.id}`}
                        >
                          <SiXero className="h-3 w-3" />
                          {isPaymentSyncedToJobtread && <Check className="h-3 w-3" />}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        {isPaymentSyncedToJobtread 
                          ? "Payment synced from Xero to CrewIQ" 
                          : "Payment not yet synced to CrewIQ"}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {email.jobtreadSynced && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div 
                          className={cn(
                            "flex items-center gap-1 text-xs",
                            isPaymentSyncedToXero 
                              ? "text-green-600 dark:text-green-400" 
                              : "text-muted-foreground"
                          )}
                          data-testid={`status-jobtread-payment-sync-${email.id}`}
                        >
                          <Briefcase className="h-3 w-3" />
                          {isPaymentSyncedToXero && <Check className="h-3 w-3" />}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        {isPaymentSyncedToXero 
                          ? "Payment synced from CrewIQ to Xero" 
                          : "Payment not yet synced to Xero"}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
              {isPaid && (!isPaymentSyncedToJobtread || !isPaymentSyncedToXero) && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => onSyncPayment?.(email.id)}
                  disabled={isLoading}
                  data-testid={`button-sync-payment-${email.id}`}
                >
                  <RefreshCw className="h-4 w-4 mr-1.5" />
                  Sync Payment
                </Button>
              )}
            </div>
          </>
        )}
        
        {approvalHistory && approvalHistory.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <History className="h-3 w-3" />
                Approval History
              </div>
              <div className="space-y-2">
                {approvalHistory.map((action, index) => (
                  <div 
                    key={action.id} 
                    className="flex items-start gap-2 text-sm"
                    data-testid={`approval-action-${index}`}
                  >
                    <div className={cn(
                      "flex-shrink-0 mt-0.5 h-5 w-5 rounded-full flex items-center justify-center",
                      action.action === "approved" && "bg-green-500/10 text-green-700 dark:text-green-400",
                      action.action === "rejected" && "bg-red-500/10 text-red-700 dark:text-red-400",
                      action.action === "escalated" && "bg-orange-500/10 text-orange-700 dark:text-orange-400"
                    )}>
                      {action.action === "approved" && <Check className="h-3 w-3" />}
                      {action.action === "rejected" && <X className="h-3 w-3" />}
                      {action.action === "escalated" && <AlertTriangle className="h-3 w-3" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">
                        <span className="font-medium">{action.action === "escalated" ? "Over Limit" : action.action.charAt(0).toUpperCase() + action.action.slice(1)}</span>
                        {action.userId && action.userId !== "system" && (
                          <span className="text-muted-foreground"> by {action.userId}</span>
                        )}
                      </p>
                      {action.notes && (
                        <p className="text-xs text-muted-foreground truncate">{action.notes}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        <Clock className="h-3 w-3 inline mr-1" />
                        {new Date(action.createdAt).toLocaleString("en-AU", {
                          dateStyle: "short",
                          timeStyle: "short"
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>

      <CardFooter className="flex flex-col gap-2 pt-4">
        <div className="flex gap-3 w-full">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onView?.(email.id)}
            disabled={isLoading}
            data-testid={`button-view-${email.id}`}
          >
            <Eye className="h-4 w-4 mr-1.5" />
            Details
          </Button>
          {email.attachmentPath && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => window.open(`/api/emails/${email.id}/attachment`, '_blank')}
              disabled={isLoading}
              data-testid={`button-view-original-${email.id}`}
            >
              <FileText className="h-4 w-4 mr-1.5" />
              View
            </Button>
          )}
          {(email.status === "pending" || email.status === "draft" || email.status === "escalated") && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => onEdit?.(email.id)}
                disabled={isLoading}
                data-testid={`button-edit-${email.id}`}
              >
                <Pencil className="h-4 w-4 mr-1.5" />
                Edit
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="flex-1"
                onClick={() => onReject?.(email.id)}
                disabled={isLoading}
                data-testid={`button-reject-${email.id}`}
              >
                <X className="h-4 w-4 mr-1.5" />
                Reject
              </Button>
              <Button
                size="sm"
                className="flex-1"
                onClick={() => onApprove?.(email.id)}
                disabled={isLoading}
                data-testid={`button-approve-${email.id}`}
              >
                <Check className="h-4 w-4 mr-1.5" />
                Approve
              </Button>
            </>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-muted-foreground"
          onClick={() => onFeedback?.(email.id)}
          disabled={isLoading}
          data-testid={`button-feedback-${email.id}`}
        >
          <MessageSquareWarning className="h-4 w-4 mr-1.5" />
          Report Extraction Issue
        </Button>
      </CardFooter>
    </Card>
  );
}
