import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { InvoiceReviewCard } from "@/components/invoice-review-card";
import { InvoiceDetailDialog } from "@/components/invoice-detail-dialog";
import { EditInvoiceDialog } from "@/components/edit-invoice-dialog";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Search, Filter, RefreshCw, FileText, CheckCircle2 } from "lucide-react";
import type { ProcessedEmail } from "@shared/schema";

export default function ReviewQueue() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedEmail, setSelectedEmail] = useState<ProcessedEmail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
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

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div>
        <h1 className="text-2xl font-semibold">Review Queue</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Review and approve vendor bills processed by AI
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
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
            <InvoiceReviewCard
              key={email.id}
              email={email}
              onApprove={handleApprove}
              onReject={handleReject}
              onView={handleView}
              onEdit={handleEdit}
              onFeedback={handleFeedback}
              isLoading={approveMutation.isPending || rejectMutation.isPending}
            />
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
