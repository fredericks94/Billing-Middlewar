import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { staggerContainer, cardVariant, tabContentVariant, fadeInUp } from "@/lib/motion";
import { SuccessAnimation } from "@/components/success-animation";
import { InvoiceReviewCard } from "@/components/invoice-review-card";
import { InvoiceDetailDialog } from "@/components/invoice-detail-dialog";
import { EditInvoiceDialog } from "@/components/edit-invoice-dialog";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Search, Filter, RefreshCw, FileText, CheckCircle2, Check, X, XCircle, Download, ChevronDown, ChevronUp, CalendarIcon, SlidersHorizontal, CalendarClock, Clock, Trash2, ArrowLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import type { ProcessedEmail } from "@shared/schema";
import { isDueSoon, isOverdue } from "@/lib/due-date-utils";
import { differenceInDays } from "date-fns";

export default function ReviewQueue() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedEmail, setSelectedEmail] = useState<ProcessedEmail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  
  // Animation states
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  
  // Advanced filter states
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
  const [toDate, setToDate] = useState<Date | undefined>(undefined);
  const [minAmount, setMinAmount] = useState<string>("");
  const [maxAmount, setMaxAmount] = useState<string>("");
  const [vendorFilter, setVendorFilter] = useState<string>("all");
  const [dueStatusFilter, setDueStatusFilter] = useState<string>("all");
  
  const { toast } = useToast();

  const { data: emails, isLoading, refetch } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails"],
  });

  // Extract unique vendors from emails for the dropdown
  const uniqueVendors = useMemo(() => {
    if (!emails) return [];
    const vendors = emails
      .map((email) => email.vendorName)
      .filter((name): name is string => !!name);
    return Array.from(new Set(vendors)).sort();
  }, [emails]);

  // Count emails by status for tab badges
  const statusCounts = useMemo(() => {
    if (!emails) return { pending: 0, approved: 0, rejected: 0, draft: 0 };
    return {
      pending: emails.filter(e => e.status === "pending" || e.status === "draft").length,
      approved: emails.filter(e => e.status === "approved").length,
      rejected: emails.filter(e => e.status === "rejected").length,
      draft: emails.filter(e => e.status === "draft").length,
    };
  }, [emails]);

  // Calculate days until auto-deletion for rejected invoices (30 days from rejection)
  const getDaysUntilDeletion = (email: ProcessedEmail) => {
    if (email.status !== "rejected" || !email.rejectedAt) return null;
    const rejectedDate = new Date(email.rejectedAt);
    const deletionDate = new Date(rejectedDate);
    deletionDate.setDate(deletionDate.getDate() + 30);
    const daysRemaining = differenceInDays(deletionDate, new Date());
    return Math.max(0, daysRemaining);
  };

  const invalidateAllEmailQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
    queryClient.invalidateQueries({ queryKey: ["/api/emails?status=pending"] });
    queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
    queryClient.invalidateQueries({ queryKey: ["/api/audit-logs?limit=10"] });
  };

  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/emails/${id}/approve`);
      return response.json();
    },
    onSuccess: (data) => {
      invalidateAllEmailQueries();
      const syncDetails: string[] = [];
      const syncErrors: string[] = [];
      
      if (data.jobtreadResult?.success) syncDetails.push("CrewIQ");
      if (data.xeroResult?.success) syncDetails.push("Xero");
      if (data.xeroResult?.error) syncErrors.push(`Xero: ${data.xeroResult.error}`);
      
      // Show success animation
      setSuccessMessage(syncDetails.length > 0 
        ? `Synced to ${syncDetails.join(" & ")}` 
        : "Approved");
      setShowSuccessAnimation(true);
      
      // Determine the description
      let description = "";
      if (syncDetails.length > 0) {
        description = `Synced to ${syncDetails.join(" and ")}.`;
      } else if (syncErrors.length > 0) {
        description = `Bill approved. ${syncErrors.join(". ")}`;
      } else {
        description = "Bill approved successfully.";
      }
      
      toast({
        title: "Bill Approved",
        description,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to approve the bill. Please try again.",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/emails/${id}/reject`),
    onSuccess: () => {
      invalidateAllEmailQueries();
      toast({
        title: "Bill Rejected",
        description: "The vendor bill has been rejected.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to reject the bill. Please try again.",
        variant: "destructive",
      });
    },
  });

  const bulkActionMutation = useMutation({
    mutationFn: async ({ ids, action }: { ids: number[], action: 'approve' | 'reject' }) => {
      const response = await apiRequest("POST", "/api/emails/bulk-action", { ids, action });
      return response.json();
    },
    onSuccess: (data, variables) => {
      invalidateAllEmailQueries();
      setSelectedIds(new Set());
      
      const actionText = variables.action === "approve" ? "approved" : "rejected";
      
      // Show success animation for approvals
      if (variables.action === "approve" && data.successCount > 0) {
        setSuccessMessage(`${data.successCount} bills approved`);
        setShowSuccessAnimation(true);
      }
      
      toast({
        title: `Bulk Action Complete`,
        description: `Successfully ${actionText} ${data.successCount} invoice(s).${data.errors?.length > 0 ? ` ${data.errors[0]}` : ""}`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to perform bulk action. Please try again.",
        variant: "destructive",
      });
    },
  });

  const filteredEmails = emails?.filter((email) => {
    const matchesSearch =
      !searchQuery ||
      email.vendorName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.invoiceNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.subject.toLowerCase().includes(searchQuery.toLowerCase());

    // "pending" tab shows both pending and draft status
    const matchesStatus =
      statusFilter === "all" || 
      (statusFilter === "pending" && (email.status === "pending" || email.status === "draft")) ||
      email.status === statusFilter;

    // Date range filter (invoice date)
    let matchesDateRange = true;
    if (fromDate || toDate) {
      const invoiceDate = email.invoiceDate ? new Date(email.invoiceDate) : null;
      if (invoiceDate) {
        if (fromDate && invoiceDate < fromDate) {
          matchesDateRange = false;
        }
        if (toDate) {
          const toDateEnd = new Date(toDate);
          toDateEnd.setHours(23, 59, 59, 999);
          if (invoiceDate > toDateEnd) {
            matchesDateRange = false;
          }
        }
      } else {
        // If there's no invoice date but we're filtering by date, exclude it
        matchesDateRange = false;
      }
    }

    // Amount range filter (total)
    let matchesAmountRange = true;
    const minAmountNum = minAmount ? parseFloat(minAmount) : null;
    const maxAmountNum = maxAmount ? parseFloat(maxAmount) : null;
    if (minAmountNum !== null || maxAmountNum !== null) {
      const total = email.total;
      if (total !== null && total !== undefined) {
        if (minAmountNum !== null && total < minAmountNum) {
          matchesAmountRange = false;
        }
        if (maxAmountNum !== null && total > maxAmountNum) {
          matchesAmountRange = false;
        }
      } else {
        // If there's no total but we're filtering by amount, exclude it
        matchesAmountRange = false;
      }
    }

    // Vendor filter
    const matchesVendor =
      vendorFilter === "all" || email.vendorName === vendorFilter;

    // Due status filter
    let matchesDueStatus = true;
    if (dueStatusFilter === "due-soon") {
      matchesDueStatus = isDueSoon(email.dueDate);
    } else if (dueStatusFilter === "overdue") {
      matchesDueStatus = isOverdue(email.dueDate);
    } else if (dueStatusFilter === "urgent") {
      matchesDueStatus = isDueSoon(email.dueDate) || isOverdue(email.dueDate);
    }

    return matchesSearch && matchesStatus && matchesDateRange && matchesAmountRange && matchesVendor && matchesDueStatus;
  });

  // Check if any advanced filters are active
  const hasActiveAdvancedFilters = fromDate || toDate || minAmount || maxAmount || vendorFilter !== "all" || dueStatusFilter !== "all";

  const handleClearAdvancedFilters = () => {
    setFromDate(undefined);
    setToDate(undefined);
    setMinAmount("");
    setMaxAmount("");
    setVendorFilter("all");
    setDueStatusFilter("all");
  };

  const selectableEmails = filteredEmails?.filter(
    email => email.status === "pending" || email.status === "draft"
  ) || [];

  const handleApprove = (id: number) => {
    approveMutation.mutate(id);
  };

  const handleReject = (id: number) => {
    rejectMutation.mutate(id);
  };

  const handleView = (id: number) => {
    const email = emails?.find((e) => e.id === id);
    if (email) {
      setSelectedEmail(email);
      setDetailOpen(true);
    }
  };

  const handleEdit = (id: number) => {
    const email = emails?.find((e) => e.id === id);
    if (email) {
      setSelectedEmail(email);
      setEditOpen(true);
    }
  };

  const handleFeedback = (id: number) => {
    const email = emails?.find((e) => e.id === id);
    if (email) {
      setSelectedEmail(email);
      setFeedbackOpen(true);
    }
  };

  const handleSelectEmail = (id: number, checked: boolean) => {
    const newSelected = new Set(selectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allSelectableIds = selectableEmails.map(e => e.id);
      setSelectedIds(new Set(allSelectableIds));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleBulkApprove = () => {
    if (selectedIds.size > 0) {
      bulkActionMutation.mutate({ ids: Array.from(selectedIds), action: 'approve' });
    }
  };

  const handleBulkReject = () => {
    if (selectedIds.size > 0) {
      bulkActionMutation.mutate({ ids: Array.from(selectedIds), action: 'reject' });
    }
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const allSelectableSelected = selectableEmails.length > 0 && 
    selectableEmails.every(email => selectedIds.has(email.id));
  const someSelected = selectedIds.size > 0;

  const handleExportCSV = () => {
    const params = new URLSearchParams();
    params.set('status', statusFilter);
    if (fromDate) {
      params.set('startDate', fromDate.toISOString().split('T')[0]);
    }
    if (toDate) {
      params.set('endDate', toDate.toISOString().split('T')[0]);
    }
    window.open(`/api/export/invoices/csv?${params.toString()}`, '_blank');
  };

  const handleExportPDF = () => {
    const params = new URLSearchParams();
    params.set('status', statusFilter);
    if (fromDate) {
      params.set('startDate', fromDate.toISOString().split('T')[0]);
    }
    if (toDate) {
      params.set('endDate', toDate.toISOString().split('T')[0]);
    }
    window.open(`/api/export/invoices/pdf?${params.toString()}`, '_blank');
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden pb-24 animate-fade-in">
      <motion.div
        variants={fadeInUp}
        initial="initial"
        animate="animate"
      >
        <div className="flex items-center gap-3">
          <Link href="/financial">
            <Button variant="ghost" size="icon" data-testid="button-back-to-financial">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Vendor Bills</h1>
            <p className="text-muted-foreground text-sm">
              Review and approve vendor bills processed by AI
            </p>
          </div>
        </div>
      </motion.div>

      {/* Status Tabs */}
      <Tabs value={statusFilter} onValueChange={setStatusFilter} className="w-full">
        <TabsList className="grid w-full max-w-lg grid-cols-4" data-testid="tabs-status-filter">
          <TabsTrigger value="all" className="flex items-center gap-2" data-testid="tab-all">
            All
          </TabsTrigger>
          <TabsTrigger value="pending" className="flex items-center gap-2" data-testid="tab-pending">
            <Clock className="h-3.5 w-3.5" />
            Pending
            {statusCounts.pending > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                {statusCounts.pending}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="approved" className="flex items-center gap-2" data-testid="tab-approved">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Approved
            {statusCounts.approved > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                {statusCounts.approved}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="rejected" className="flex items-center gap-2" data-testid="tab-rejected">
            <XCircle className="h-3.5 w-3.5" />
            Rejected
            {statusCounts.rejected > 0 && (
              <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-xs">
                {statusCounts.rejected}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Show auto-deletion notice for rejected tab */}
      {statusFilter === "rejected" && statusCounts.rejected > 0 && (
        <div className="flex items-center gap-3 text-sm text-muted-foreground gradient-warning-subtle px-4 py-3 rounded-lg border border-warning/20">
          <Trash2 className="h-4 w-4 text-warning" />
          <span>Rejected invoices are automatically deleted after 30 days</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        {selectableEmails.length > 0 && (
          <div className="flex items-center gap-2">
            <Checkbox
              id="select-all"
              checked={allSelectableSelected}
              onCheckedChange={handleSelectAll}
              data-testid="checkbox-select-all"
            />
            <label htmlFor="select-all" className="text-sm font-medium cursor-pointer">
              Select All
            </label>
          </div>
        )}

        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by vendor, invoice number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search"
          />
        </div>

        <Select value={dueStatusFilter} onValueChange={setDueStatusFilter}>
          <SelectTrigger className="w-[160px]" data-testid="select-due-status-filter">
            <CalendarClock className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Due status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Due Dates</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
            <SelectItem value="due-soon">Due Soon</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isLoading}
          data-testid="button-refresh"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>

        <Button
          variant="outline"
          onClick={handleExportCSV}
          data-testid="button-export-csv"
        >
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>

        <Button
          variant="outline"
          onClick={handleExportPDF}
          data-testid="button-export-pdf"
        >
          <FileText className="h-4 w-4 mr-2" />
          Export PDF
        </Button>
      </div>

      {/* Advanced Filters Section */}
      <Collapsible
        open={advancedFiltersOpen}
        onOpenChange={setAdvancedFiltersOpen}
        className="border rounded-lg bg-card/50"
        data-testid="collapsible-advanced-filters"
      >
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className="w-full justify-between p-4"
            data-testid="button-toggle-advanced-filters"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4" />
              <span className="font-medium">Advanced Filters</span>
              {hasActiveAdvancedFilters && (
                <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full" data-testid="badge-active-filters">
                  Active
                </span>
              )}
            </div>
            {advancedFiltersOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="px-4 pb-4">
          <div className="grid gap-6 md:grid-cols-3 pt-2">
            {/* Date Range Filter */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Invoice Date Range</Label>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground w-10">From</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "flex-1 justify-start text-left font-normal",
                          !fromDate && "text-muted-foreground"
                        )}
                        data-testid="button-from-date"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {fromDate ? format(fromDate, "PP") : "Select date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={fromDate}
                        onSelect={setFromDate}
                        initialFocus
                        data-testid="calendar-from-date"
                      />
                    </PopoverContent>
                  </Popover>
                  {fromDate && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setFromDate(undefined)}
                      data-testid="button-clear-from-date"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground w-10">To</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "flex-1 justify-start text-left font-normal",
                          !toDate && "text-muted-foreground"
                        )}
                        data-testid="button-to-date"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {toDate ? format(toDate, "PP") : "Select date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={toDate}
                        onSelect={setToDate}
                        initialFocus
                        data-testid="calendar-to-date"
                      />
                    </PopoverContent>
                  </Popover>
                  {toDate && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setToDate(undefined)}
                      data-testid="button-clear-to-date"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Amount Range Filter */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Invoice Amount Range</Label>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground w-10">Min</Label>
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={minAmount}
                      onChange={(e) => setMinAmount(e.target.value)}
                      className="pl-7"
                      data-testid="input-min-amount"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground w-10">Max</Label>
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      type="number"
                      placeholder="No limit"
                      value={maxAmount}
                      onChange={(e) => setMaxAmount(e.target.value)}
                      className="pl-7"
                      data-testid="input-max-amount"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Vendor Filter */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Vendor</Label>
              <Select value={vendorFilter} onValueChange={setVendorFilter}>
                <SelectTrigger data-testid="select-vendor-filter">
                  <SelectValue placeholder="All vendors" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Vendors</SelectItem>
                  {uniqueVendors.map((vendor) => (
                    <SelectItem key={vendor} value={vendor}>
                      {vendor}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              {hasActiveAdvancedFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearAdvancedFilters}
                  className="w-full mt-2"
                  data-testid="button-clear-advanced-filters"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Clear All Filters
                </Button>
              )}
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <AnimatePresence mode="wait">
        {isLoading ? (
          <div key="loading" className="grid gap-6 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="border rounded-lg p-6 space-y-4">
                <div className="flex justify-between">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-6 w-20" />
                </div>
                <Skeleton className="h-4 w-32" />
                <div className="grid grid-cols-3 gap-4">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
                <Skeleton className="h-4 w-full" />
                <div className="flex gap-3">
                  <Skeleton className="h-9 flex-1" />
                  <Skeleton className="h-9 flex-1" />
                  <Skeleton className="h-9 flex-1" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredEmails && filteredEmails.length > 0 ? (
          <motion.div 
            key={statusFilter}
            className="grid gap-6 md:grid-cols-2"
            variants={staggerContainer}
            initial="initial"
            animate="animate"
          >
            {filteredEmails.map((email) => (
              <motion.div key={email.id} variants={cardVariant} className="relative">
                {(email.status === "pending" || email.status === "draft") && (
                  <div className="absolute top-4 left-4 z-10">
                    <Checkbox
                      checked={selectedIds.has(email.id)}
                      onCheckedChange={(checked) => handleSelectEmail(email.id, checked as boolean)}
                      data-testid={`checkbox-select-${email.id}`}
                      className="bg-background border-2"
                    />
                  </div>
                )}
                <InvoiceReviewCard
                  email={email}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  onView={handleView}
                  onEdit={handleEdit}
                  onFeedback={handleFeedback}
                  isLoading={approveMutation.isPending || rejectMutation.isPending}
                />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div 
            key="empty"
            className="flex flex-col items-center justify-center py-20 text-center"
            variants={tabContentVariant}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            {statusFilter === "pending" ? (
              <>
                <motion.div 
                  className="relative mb-6"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                >
                  <div className="h-20 w-20 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/10 flex items-center justify-center">
                    <CheckCircle2 className="h-10 w-10 text-green-500" />
                  </div>
                  <motion.div 
                    className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-green-500 flex items-center justify-center"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.3, type: "spring", stiffness: 400 }}
                  >
                    <Check className="h-3.5 w-3.5 text-white" />
                  </motion.div>
                </motion.div>
                <h3 className="text-xl font-semibold mb-2">All Caught Up</h3>
                <p className="text-muted-foreground max-w-sm">
                  Great work! All vendor bills have been reviewed. New invoices will appear here automatically.
                </p>
              </>
            ) : statusFilter === "approved" ? (
              <>
                <motion.div 
                  className="relative mb-6"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                >
                  <div className="h-20 w-20 rounded-full bg-gradient-to-br from-primary/20 to-accent/10 flex items-center justify-center">
                    <CheckCircle2 className="h-10 w-10 text-primary" />
                  </div>
                </motion.div>
                <h3 className="text-xl font-semibold mb-2">No Approved Bills Yet</h3>
                <p className="text-muted-foreground max-w-sm">
                  Bills you approve will appear here. Head to the Pending tab to review incoming invoices.
                </p>
              </>
            ) : statusFilter === "rejected" ? (
              <>
                <motion.div 
                  className="relative mb-6"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                >
                  <div className="h-20 w-20 rounded-full bg-gradient-to-br from-muted/50 to-muted/20 flex items-center justify-center">
                    <XCircle className="h-10 w-10 text-muted-foreground/50" />
                  </div>
                </motion.div>
                <h3 className="text-xl font-semibold mb-2">No Rejected Bills</h3>
                <p className="text-muted-foreground max-w-sm">
                  Rejected invoices appear here and are automatically cleaned up after 30 days.
                </p>
              </>
            ) : (
              <>
                <motion.div 
                  className="relative mb-6"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                >
                  <div className="h-20 w-20 rounded-full bg-gradient-to-br from-muted/50 to-muted/20 flex items-center justify-center">
                    <FileText className="h-10 w-10 text-muted-foreground/50" />
                  </div>
                </motion.div>
                <h3 className="text-xl font-semibold mb-2">No Results Found</h3>
                <p className="text-muted-foreground max-w-sm">
                  Try adjusting your search or filter criteria to find what you're looking for.
                </p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {someSelected && (
        <div 
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 gradient-primary text-primary-foreground px-6 py-3 rounded-lg shadow-premium-lg flex items-center gap-4 animate-fade-in"
          data-testid="bulk-action-bar"
        >
          <span className="font-semibold kpi-value" data-testid="text-selected-count">
            {selectedIds.size} selected
          </span>
          <div className="h-6 w-px bg-primary-foreground/30" />
          <Button
            size="sm"
            variant="secondary"
            onClick={handleBulkApprove}
            disabled={bulkActionMutation.isPending}
            data-testid="button-bulk-approve"
          >
            <Check className="h-4 w-4 mr-1.5" />
            Approve All
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="bg-destructive text-destructive-foreground"
            onClick={handleBulkReject}
            disabled={bulkActionMutation.isPending}
            data-testid="button-bulk-reject"
          >
            <X className="h-4 w-4 mr-1.5" />
            Reject All
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-primary-foreground"
            onClick={handleClearSelection}
            disabled={bulkActionMutation.isPending}
            data-testid="button-clear-selection"
          >
            <XCircle className="h-4 w-4 mr-1.5" />
            Clear
          </Button>
        </div>
      )}

      <InvoiceDetailDialog
        email={selectedEmail}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onApprove={handleApprove}
        onReject={handleReject}
        isLoading={approveMutation.isPending || rejectMutation.isPending}
      />

      <EditInvoiceDialog
        email={selectedEmail}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      {selectedEmail && (
        <FeedbackDialog
          open={feedbackOpen}
          onOpenChange={setFeedbackOpen}
          emailId={selectedEmail.id}
          vendorName={selectedEmail.vendorName}
          invoiceNumber={selectedEmail.invoiceNumber}
        />
      )}

      <SuccessAnimation
        show={showSuccessAnimation}
        type="success"
        message={successMessage}
        onComplete={() => setShowSuccessAnimation(false)}
      />
    </div>
  );
}
