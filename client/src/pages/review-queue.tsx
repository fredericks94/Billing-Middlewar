import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Search, Filter, RefreshCw, FileText, CheckCircle2, Check, X, XCircle, Download } from "lucide-react";
import type { ProcessedEmail } from "@shared/schema";

export default function ReviewQueue() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedEmail, setSelectedEmail] = useState<ProcessedEmail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const { toast } = useToast();

  const { data: emails, isLoading, refetch } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails"],
  });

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
      if (data.jobtreadResult?.success) syncDetails.push("JobTread");
      if (data.xeroResult?.success) syncDetails.push("Xero");
      
      toast({
        title: "Bill Approved",
        description: syncDetails.length > 0 
          ? `Synced to ${syncDetails.join(" and ")}.`
          : "Bill approved. No integrations connected.",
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

    const matchesStatus =
      statusFilter === "all" || email.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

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
    const params = new URLSearchParams({ format: 'csv' });
    if (statusFilter !== 'all') {
      params.set('status', statusFilter);
    }
    window.open(`/api/invoices/export?${params.toString()}`, '_blank');
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden pb-24">
      <div>
        <h1 className="text-2xl font-semibold">Review Queue</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Review and approve vendor bills processed by AI
        </p>
      </div>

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

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]" data-testid="select-status-filter">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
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
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2">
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
        <div className="grid gap-6 md:grid-cols-2">
          {filteredEmails.map((email) => (
            <div key={email.id} className="relative">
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
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          {statusFilter === "pending" || statusFilter === "all" ? (
            <>
              <CheckCircle2 className="h-16 w-16 text-muted-foreground/30 mb-4" />
              <h3 className="text-lg font-medium">No pending reviews</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                All vendor bills have been reviewed. New bills will appear here when they're processed.
              </p>
            </>
          ) : (
            <>
              <FileText className="h-16 w-16 text-muted-foreground/30 mb-4" />
              <h3 className="text-lg font-medium">No results found</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                Try adjusting your search or filter criteria.
              </p>
            </>
          )}
        </div>
      )}

      {someSelected && (
        <div 
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-primary text-primary-foreground px-6 py-3 rounded-lg shadow-lg flex items-center gap-4"
          data-testid="bulk-action-bar"
        >
          <span className="font-medium" data-testid="text-selected-count">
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
    </div>
  );
}
