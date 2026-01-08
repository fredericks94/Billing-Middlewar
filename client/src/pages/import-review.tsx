import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
import {
  CheckCircle,
  XCircle,
  Pencil,
  ChevronRight,
  Upload,
  FileSpreadsheet,
  Clock,
  AlertTriangle,
  CheckCheck,
  Ban,
  RefreshCw,
} from "lucide-react";
import type { ImportBatch, ImportItem } from "@shared/schema";

const container = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; className: string }> = {
    pending: { label: "Pending", className: "jt-badge-warning" },
    approved: { label: "Approved", className: "jt-badge-success" },
    declined: { label: "Declined", className: "jt-badge-destructive" },
    imported: { label: "Imported", className: "jt-badge-info" },
    error: { label: "Error", className: "jt-badge-destructive" },
    analyzing: { label: "Analyzing", className: "jt-badge-info" },
    ready_for_review: { label: "Ready for Review", className: "jt-badge-warning" },
    completed: { label: "Completed", className: "jt-badge-success" },
    failed: { label: "Failed", className: "jt-badge-destructive" },
  };
  const c = config[status] || { label: status, className: "jt-badge-neutral" };
  return <Badge className={c.className}>{c.label}</Badge>;
}

function EditItemDialog({
  item,
  open,
  onOpenChange,
  onSave,
}: {
  item: ImportItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: Record<string, string>) => void;
}) {
  const [editedData, setEditedData] = useState<Record<string, string>>({});

  const currentData = item
    ? { ...(item.rawData as Record<string, string>), ...(item.mappedData as Record<string, string> || {}), ...editedData }
    : {};

  const handleFieldChange = (key: string, value: string) => {
    setEditedData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    onSave(editedData);
    setEditedData({});
  };

  if (!item) return null;

  const displayData = { ...(item.rawData as Record<string, string>), ...(item.mappedData as Record<string, string> || {}) };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Import Item</DialogTitle>
          <DialogDescription>
            Modify the data before approving. Changes will be saved and used during import.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {Object.entries(displayData).map(([key, value]) => (
            <div key={key} className="grid grid-cols-3 gap-4 items-center">
              <label className="text-sm font-medium text-right text-muted-foreground">
                {key}
              </label>
              <Input
                className="col-span-2"
                value={editedData[key] ?? value ?? ""}
                onChange={(e) => handleFieldChange(key, e.target.value)}
                data-testid={`input-edit-${key}`}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-edit">
            Cancel
          </Button>
          <Button onClick={handleSave} data-testid="button-save-edit">
            Save & Approve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeclineDialog({
  open,
  onOpenChange,
  onDecline,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecline: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  const handleDecline = () => {
    onDecline(reason);
    setReason("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Decline Item</DialogTitle>
          <DialogDescription>
            Optionally provide a reason for declining this import item.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Textarea
            placeholder="Reason for declining (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            data-testid="input-decline-reason"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-decline">
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDecline} data-testid="button-confirm-decline">
            Decline
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BatchReviewPanel({ batch, onBack }: { batch: ImportBatch; onBack: () => void }) {
  const { toast } = useToast();
  const [editItem, setEditItem] = useState<ImportItem | null>(null);
  const [declineItem, setDeclineItem] = useState<ImportItem | null>(null);
  const [filter, setFilter] = useState<string>("all");

  const { data: items = [], isLoading } = useQuery<ImportItem[]>({
    queryKey: ["/api/import-batches", batch.id, "items"],
    queryFn: async () => {
      const res = await fetch(`/api/import-batches/${batch.id}/items`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch items");
      return res.json();
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const res = await apiRequest("POST", `/api/import-items/${itemId}/approve`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batch.id, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      toast({ title: "Item approved" });
    },
    onError: () => {
      toast({ title: "Failed to approve item", variant: "destructive" });
    },
  });

  const declineMutation = useMutation({
    mutationFn: async ({ itemId, reason }: { itemId: number; reason: string }) => {
      const res = await apiRequest("POST", `/api/import-items/${itemId}/decline`, { reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batch.id, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      toast({ title: "Item declined" });
    },
    onError: () => {
      toast({ title: "Failed to decline item", variant: "destructive" });
    },
  });

  const editApproveMutation = useMutation({
    mutationFn: async ({ itemId, editedData }: { itemId: number; editedData: Record<string, string> }) => {
      const res = await apiRequest("POST", `/api/import-items/${itemId}/edit-approve`, { editedData });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batch.id, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      toast({ title: "Item edited and approved" });
      setEditItem(null);
    },
    onError: () => {
      toast({ title: "Failed to edit item", variant: "destructive" });
    },
  });

  const bulkApproveMutation = useMutation({
    mutationFn: async (itemIds: number[]) => {
      const res = await apiRequest("POST", "/api/import-items/bulk-action", {
        itemIds,
        action: "approve",
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches", batch.id, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      toast({ title: `${data.updated} items approved` });
    },
    onError: () => {
      toast({ title: "Failed to approve items", variant: "destructive" });
    },
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/import-batches/${batch.id}/import`, {});
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/import-batches"] });
      toast({ title: `Import complete: ${data.importedCount} records imported` });
    },
    onError: () => {
      toast({ title: "Import failed", variant: "destructive" });
    },
  });

  const filteredItems = items.filter((item) => {
    if (filter === "all") return true;
    return item.status === filter;
  });

  const pendingItems = items.filter((i) => i.status === "pending");
  const approvedItems = items.filter((i) => i.status === "approved");
  const declinedItems = items.filter((i) => i.status === "declined");

  const handleApproveAll = () => {
    const pendingIds = pendingItems.map((i) => i.id);
    if (pendingIds.length > 0) {
      bulkApproveMutation.mutate(pendingIds);
    }
  };

  const handleDecline = (reason: string) => {
    if (declineItem) {
      declineMutation.mutate({ itemId: declineItem.id, reason });
      setDeclineItem(null);
    }
  };

  const handleEditSave = (editedData: Record<string, string>) => {
    if (editItem) {
      editApproveMutation.mutate({ itemId: editItem.id, editedData });
    }
  };

  const getDisplayValue = (item: ImportItem, key: string): string => {
    const raw = item.rawData as Record<string, string>;
    const mapped = (item.mappedData as Record<string, string>) || {};
    const edited = ((item as any).editedData as Record<string, string>) || {};
    return edited[key] ?? mapped[key] ?? raw[key] ?? "";
  };

  const getDataKeys = (item: ImportItem): string[] => {
    const raw = item.rawData as Record<string, string>;
    return Object.keys(raw).slice(0, 5);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack} data-testid="button-back">
            <ChevronRight className="h-4 w-4 rotate-180" />
          </Button>
          <div>
            <h2 className="text-xl font-semibold">{batch.name}</h2>
            <p className="text-sm text-muted-foreground">{batch.fileName}</p>
          </div>
          <StatusBadge status={batch.status} />
        </div>
        <div className="flex items-center gap-2">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-[140px]" data-testid="select-filter">
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All ({items.length})</SelectItem>
              <SelectItem value="pending">Pending ({pendingItems.length})</SelectItem>
              <SelectItem value="approved">Approved ({approvedItems.length})</SelectItem>
              <SelectItem value="declined">Declined ({declinedItems.length})</SelectItem>
            </SelectContent>
          </Select>
          {pendingItems.length > 0 && (
            <Button
              variant="outline"
              onClick={handleApproveAll}
              disabled={bulkApproveMutation.isPending}
              data-testid="button-approve-all"
            >
              <CheckCheck className="h-4 w-4 mr-2" />
              Approve All ({pendingItems.length})
            </Button>
          )}
          {approvedItems.length > 0 && (
            <Button
              onClick={() => importMutation.mutate()}
              disabled={importMutation.isPending}
              data-testid="button-import-approved"
            >
              <Upload className="h-4 w-4 mr-2" />
              Import ({approvedItems.length})
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No items found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px]">#</TableHead>
                  <TableHead>Data Type</TableHead>
                  <TableHead>Preview</TableHead>
                  <TableHead>AI Confidence</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((item, index) => {
                  const keys = getDataKeys(item);
                  const previewText = keys
                    .map((k) => `${k}: ${getDisplayValue(item, k)}`)
                    .join(" | ");

                  return (
                    <TableRow key={item.id} data-testid={`row-import-item-${item.id}`}>
                      <TableCell className="font-mono text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{item.dataType}</Badge>
                      </TableCell>
                      <TableCell className="max-w-md truncate text-sm text-muted-foreground">
                        {previewText}
                      </TableCell>
                      <TableCell>
                        {item.aiConfidence ? (
                          <span
                            className={
                              item.aiConfidence >= 0.8
                                ? "text-green-600"
                                : item.aiConfidence >= 0.5
                                ? "text-yellow-600"
                                : "text-red-600"
                            }
                          >
                            {Math.round(item.aiConfidence * 100)}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={item.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {item.status === "pending" ? (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
                              onClick={() => approveMutation.mutate(item.id)}
                              disabled={approveMutation.isPending}
                              data-testid={`button-approve-${item.id}`}
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => setEditItem(item)}
                              data-testid={`button-edit-${item.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => setDeclineItem(item)}
                              data-testid={`button-decline-${item.id}`}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : item.status === "approved" ? (
                          <span className="text-sm text-green-600 flex items-center justify-end gap-1">
                            <CheckCircle className="h-4 w-4" />
                            Approved
                          </span>
                        ) : item.status === "declined" ? (
                          <span className="text-sm text-red-600 flex items-center justify-end gap-1">
                            <Ban className="h-4 w-4" />
                            Declined
                          </span>
                        ) : (
                          <StatusBadge status={item.status} />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <EditItemDialog
        item={editItem}
        open={!!editItem}
        onOpenChange={(open) => !open && setEditItem(null)}
        onSave={handleEditSave}
      />

      <DeclineDialog
        open={!!declineItem}
        onOpenChange={(open) => !open && setDeclineItem(null)}
        onDecline={handleDecline}
      />
    </div>
  );
}

export default function ImportReviewPage() {
  const [selectedBatch, setSelectedBatch] = useState<ImportBatch | null>(null);

  const { data: batches = [], isLoading } = useQuery<ImportBatch[]>({
    queryKey: ["/api/import-batches"],
  });

  const pendingBatches = batches.filter(
    (b) => b.status === "ready_for_review" || b.status === "pending" || b.status === "analyzing"
  );

  if (selectedBatch) {
    return (
      <div className="p-6">
        <BatchReviewPanel batch={selectedBatch} onBack={() => setSelectedBatch(null)} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Import Review</h1>
          <p className="text-muted-foreground">Review and approve imported data line by line</p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : batches.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileSpreadsheet className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-medium mb-2">No imports yet</h3>
            <p className="text-muted-foreground mb-4">
              Import data from CSV files using the import wizard on entity pages (Vendors, Employees, etc.)
            </p>
          </CardContent>
        </Card>
      ) : (
        <motion.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {batches.map((batch) => (
            <motion.div key={batch.id} variants={item}>
              <Card
                className="cursor-pointer hover-elevate transition-all"
                onClick={() => setSelectedBatch(batch)}
                data-testid={`card-batch-${batch.id}`}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base truncate">{batch.name}</CardTitle>
                    <StatusBadge status={batch.status} />
                  </div>
                  <CardDescription className="truncate">{batch.fileName}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <FileSpreadsheet className="h-4 w-4" />
                        <span>{batch.totalRecords || 0} rows</span>
                      </div>
                      {batch.importedRecords && batch.importedRecords > 0 && (
                        <div className="flex items-center gap-1 text-green-600">
                          <CheckCircle className="h-4 w-4" />
                          <span>{batch.importedRecords} imported</span>
                        </div>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
