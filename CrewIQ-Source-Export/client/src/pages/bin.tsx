import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Search, Trash2, RotateCcw, FileText, AlertTriangle } from "lucide-react";
import type { ProcessedEmail } from "@shared/schema";

export default function Bin() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteAllDialogOpen, setDeleteAllDialogOpen] = useState(false);
  const { toast } = useToast();

  const { data: emails, isLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=rejected"],
  });

  const rejectedEmails = emails || [];

  const filteredEmails = rejectedEmails.filter((email) => {
    const matchesSearch =
      !searchQuery ||
      email.vendorName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.invoiceNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.subject?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
    queryClient.invalidateQueries({ queryKey: ["/api/emails?status=rejected"] });
    queryClient.invalidateQueries({ queryKey: ["/api/emails?status=pending"] });
    queryClient.invalidateQueries({ queryKey: ["/api/emails?status=draft"] });
    queryClient.invalidateQueries({ queryKey: ["/api/emails?status=approved"] });
    queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
    queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
  };

  const restoreMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/emails/${id}/restore`);
      return response.json();
    },
    onSuccess: () => {
      invalidateQueries();
      toast({
        title: "Invoice Restored",
        description: "The invoice has been moved back to the review queue.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to restore the invoice.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const response = await apiRequest("POST", "/api/emails/permanent-delete", { ids });
      return response.json();
    },
    onSuccess: (data: { deletedCount: number; deletedIds: number[] }) => {
      invalidateQueries();
      setSelectedIds(new Set());
      toast({
        title: "Permanently Deleted",
        description: `${data.deletedCount} invoice(s) permanently deleted.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete invoices.",
        variant: "destructive",
      });
    },
  });

  const bulkRestoreMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const response = await apiRequest("POST", "/api/emails/bulk-restore", { ids });
      return response.json();
    },
    onSuccess: (data: { successCount: number; results: Array<{ id: number; success: boolean }> }) => {
      invalidateQueries();
      setSelectedIds(new Set());
      const failedCount = data.results.filter(r => !r.success).length;
      if (failedCount > 0) {
        toast({
          title: "Partial Restore",
          description: `${data.successCount} invoice(s) restored. ${failedCount} failed.`,
          variant: "default",
        });
      } else {
        toast({
          title: "Invoices Restored",
          description: `${data.successCount} invoice(s) restored to review queue.`,
        });
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to restore invoices.",
        variant: "destructive",
      });
    },
  });

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredEmails.map((e) => e.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id: number, checked: boolean) => {
    const newSet = new Set(selectedIds);
    if (checked) {
      newSet.add(id);
    } else {
      newSet.delete(id);
    }
    setSelectedIds(newSet);
  };

  const handleBulkRestore = () => {
    if (selectedIds.size > 0) {
      bulkRestoreMutation.mutate(Array.from(selectedIds));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.size > 0) {
      setDeleteDialogOpen(true);
    }
  };

  const confirmBulkDelete = () => {
    deleteMutation.mutate(Array.from(selectedIds));
    setDeleteDialogOpen(false);
  };

  const handleEmptyBin = () => {
    setDeleteAllDialogOpen(true);
  };

  const confirmEmptyBin = () => {
    const allIds = rejectedEmails.map((e) => e.id);
    deleteMutation.mutate(allIds);
    setDeleteAllDialogOpen(false);
  };

  const allSelected = filteredEmails.length > 0 && selectedIds.size === filteredEmails.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < filteredEmails.length;

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-bin-title">Bin</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Rejected invoices are stored here. You can restore or permanently delete them.
            </p>
          </div>
          {rejectedEmails.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleEmptyBin}
              disabled={deleteMutation.isPending}
              data-testid="button-empty-bin"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Empty Bin
            </Button>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search rejected invoices..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-bin-search"
            />
          </div>
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {selectedIds.size} selected
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={handleBulkRestore}
                disabled={bulkRestoreMutation.isPending}
                data-testid="button-bulk-restore"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Restore
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleBulkDelete}
                disabled={deleteMutation.isPending}
                data-testid="button-bulk-delete"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </Button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : filteredEmails.length === 0 ? (
          <Card className="shadow-premium">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="h-16 w-16 rounded-full icon-gradient-muted flex items-center justify-center mb-4">
                <Trash2 className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-medium mb-2">Bin is empty</h3>
              <p className="text-muted-foreground text-sm text-center max-w-md">
                {searchQuery
                  ? "No rejected invoices match your search."
                  : "Rejected invoices will appear here."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3 px-4 py-3 bg-muted/50 rounded-md shadow-premium">
              <Checkbox
                checked={allSelected}
                onCheckedChange={handleSelectAll}
                aria-label="Select all"
                data-testid="checkbox-select-all"
                className={someSelected ? "data-[state=checked]:bg-primary/50" : ""}
              />
              <span className="text-sm text-muted-foreground">
                {filteredEmails.length} rejected invoice{filteredEmails.length !== 1 ? "s" : ""}
              </span>
            </div>

            {filteredEmails.map((email) => (
              <Card key={email.id} className="shadow-premium hover-elevate" data-testid={`card-bin-item-${email.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={selectedIds.has(email.id)}
                      onCheckedChange={(checked) => handleSelectOne(email.id, checked as boolean)}
                      aria-label={`Select ${email.vendorName || "invoice"}`}
                      data-testid={`checkbox-bin-item-${email.id}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span className="font-medium truncate" data-testid={`text-vendor-${email.id}`}>
                              {email.vendorName || "Unknown Vendor"}
                            </span>
                            <Badge variant="destructive" className="shrink-0">
                              Rejected
                            </Badge>
                          </div>
                          <div className="text-sm text-muted-foreground space-y-0.5">
                            {email.invoiceNumber && (
                              <p>Invoice: {email.invoiceNumber}</p>
                            )}
                            <p className="truncate">{email.subject}</p>
                            {email.rejectedAt && (
                              <p className="text-xs">
                                Rejected: {format(new Date(email.rejectedAt), "MMM d, yyyy 'at' h:mm a")}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {email.total && (
                            <span className="font-medium" data-testid={`text-total-${email.id}`}>
                              ${email.total.toFixed(2)}
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => restoreMutation.mutate(email.id)}
                            disabled={restoreMutation.isPending}
                            data-testid={`button-restore-${email.id}`}
                          >
                            <RotateCcw className="h-4 w-4 mr-1" />
                            Restore
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Permanently Delete Invoices?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {selectedIds.size} invoice(s). This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmBulkDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteAllDialogOpen} onOpenChange={setDeleteAllDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Empty Bin?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all {rejectedEmails.length} rejected invoice(s). This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-empty">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmEmptyBin}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-empty"
            >
              Empty Bin
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
