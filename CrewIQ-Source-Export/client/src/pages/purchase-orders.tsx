import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { 
  Package, 
  Plus, 
  Pencil, 
  Trash2, 
  Search, 
  Send,
  Check,
  Truck,
  Clock,
  X,
  Eye,
  CalendarIcon,
  ChevronRight,
  ExternalLink
} from "lucide-react";
import { SendToXeroModal, XeroLineItem } from "@/components/send-to-xero-modal";
import type { PurchaseOrder, InsertPurchaseOrder, JobtreadJob, JobtreadVendorCached, PurchaseOrderItem } from "@shared/schema";

const purchaseOrderFormSchema = z.object({
  vendorName: z.string().min(1, "Vendor name is required"),
  jobId: z.string().optional(),
  jobName: z.string().optional(),
  deliveryAddress: z.string().optional(),
  deliveryDate: z.date().optional(),
  internalNotes: z.string().optional(),
});

type PurchaseOrderFormData = z.infer<typeof purchaseOrderFormSchema>;

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
      return "badge-gradient-success";
    case "pending":
      return "badge-gradient-primary";
    case "declined":
      return "badge-gradient-destructive";
    case "draft":
    default:
      return "badge-gradient-muted";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "pending":
      return "Pending";
    case "approved":
      return "Approved";
    case "declined":
      return "Declined";
    default:
      return status;
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case "approved":
      return <Check className="h-3 w-3" />;
    case "pending":
      return <Clock className="h-3 w-3" />;
    case "declined":
      return <X className="h-3 w-3" />;
    case "draft":
    default:
      return <Pencil className="h-3 w-3" />;
  }
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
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

export default function PurchaseOrdersPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPO, setEditingPO] = useState<PurchaseOrder | null>(null);
  const [viewingPO, setViewingPO] = useState<PurchaseOrder | null>(null);
  const [deletingPO, setDeletingPO] = useState<PurchaseOrder | null>(null);
  const [isXeroModalOpen, setIsXeroModalOpen] = useState(false);
  const [xeroModalPO, setXeroModalPO] = useState<PurchaseOrder | null>(null);

  const { data: purchaseOrders, isLoading } = useQuery<PurchaseOrder[]>({
    queryKey: ["/api/purchase-orders"],
  });

  const { data: jobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: vendors } = useQuery<JobtreadVendorCached[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
  });

  // Fetch PO items when sending to Xero
  const { data: xeroModalItems } = useQuery<PurchaseOrderItem[]>({
    queryKey: ["/api/purchase-orders", xeroModalPO?.id, "items"],
    enabled: !!xeroModalPO?.id,
  });

  const form = useForm<PurchaseOrderFormData>({
    resolver: zodResolver(purchaseOrderFormSchema),
    defaultValues: {
      vendorName: "",
      jobId: "",
      jobName: "",
      deliveryAddress: "",
      deliveryDate: undefined,
      internalNotes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertPurchaseOrder>) => {
      const response = await apiRequest("POST", "/api/purchase-orders", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Purchase Order created",
        description: "New PO has been saved as draft.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create purchase order.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertPurchaseOrder> }) => {
      const response = await apiRequest("PATCH", `/api/purchase-orders/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      setIsDialogOpen(false);
      setEditingPO(null);
      form.reset();
      toast({
        title: "Purchase Order updated",
        description: "PO has been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update purchase order.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/purchase-orders/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      setDeletingPO(null);
      toast({
        title: "Purchase Order deleted",
        description: "PO has been removed successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete purchase order.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = (po?: PurchaseOrder) => {
    if (po) {
      setEditingPO(po);
      form.reset({
        vendorName: po.vendorName,
        jobId: po.jobId || "",
        jobName: po.jobName || "",
        deliveryAddress: po.deliveryAddress || "",
        deliveryDate: po.deliveryDate ? new Date(po.deliveryDate) : undefined,
        internalNotes: po.internalNotes || "",
      });
    } else {
      setEditingPO(null);
      form.reset({
        vendorName: "",
        jobId: "",
        jobName: "",
        deliveryAddress: "",
        deliveryDate: undefined,
        internalNotes: "",
      });
    }
    setIsDialogOpen(true);
  };

  const handleJobSelect = (jobId: string) => {
    const selectedJob = jobs?.find(j => j.jobtreadId === jobId);
    if (selectedJob) {
      form.setValue("jobId", selectedJob.jobtreadId);
      form.setValue("jobName", selectedJob.name);
      if (selectedJob.address && !form.getValues("deliveryAddress")) {
        form.setValue("deliveryAddress", selectedJob.address);
      }
    } else if (jobId === "__none__") {
      form.setValue("jobId", "");
      form.setValue("jobName", "");
    }
  };

  const handleSubmit = (data: PurchaseOrderFormData) => {
    const payload: Partial<InsertPurchaseOrder> = {
      vendorName: data.vendorName,
      jobId: data.jobId || null,
      jobName: data.jobName || null,
      deliveryAddress: data.deliveryAddress || null,
      deliveryDate: data.deliveryDate || null,
      internalNotes: data.internalNotes || null,
      status: "draft",
    };

    if (editingPO) {
      updateMutation.mutate({ id: editingPO.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleRowClick = (po: PurchaseOrder) => {
    setViewingPO(po);
  };

  const filteredPurchaseOrders = useMemo(() => {
    if (!purchaseOrders) return [];
    
    let filtered = purchaseOrders;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(po => 
        po.poNumber.toLowerCase().includes(query) ||
        po.vendorName.toLowerCase().includes(query) ||
        (po.jobName && po.jobName.toLowerCase().includes(query))
      );
    }

    if (statusFilter && statusFilter !== "__all__") {
      filtered = filtered.filter(po => po.status === statusFilter);
    }

    return filtered.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [purchaseOrders, searchQuery, statusFilter]);

  const totalPOs = purchaseOrders?.length || 0;
  const draftCount = purchaseOrders?.filter(po => po.status === "draft").length || 0;
  const pendingCount = purchaseOrders?.filter(po => po.status === "pending").length || 0;
  const approvedCount = purchaseOrders?.filter(po => po.status === "approved").length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Purchase Orders</h1>
          <p className="text-sm text-muted-foreground">View and manage vendor purchase orders. POs can only be created from a job.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="card-lift stat-card stat-card-accent">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total POs</CardTitle>
            <div className="icon-gradient-accent rounded-md p-2">
              <Package className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-total-pos">
              {isLoading ? <Skeleton className="h-9 w-16" /> : totalPOs}
            </div>
            <p className="text-xs text-muted-foreground mt-1">All purchase orders</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Draft</CardTitle>
            <div className="icon-gradient-muted rounded-md p-2">
              <Pencil className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-draft-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : draftCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Not yet sent</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <div className="icon-gradient-primary rounded-md p-2">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-pending-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : pendingCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting response</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <div className="icon-gradient-success rounded-md p-2">
              <Check className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-approved-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : approvedCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Approved orders</p>
          </CardContent>
        </Card>
      </div>

      <Card className="card-lift">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle className="text-sm font-medium">All Purchase Orders</CardTitle>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search PO, vendor..." 
                  className="pl-9 w-full sm:w-64"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  data-testid="input-search"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-status-filter">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Status</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="declined">Declined</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredPurchaseOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center" data-testid="empty-state">
              <div className="rounded-full bg-muted p-4 mb-4">
                <Package className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="font-medium text-lg mb-1">No purchase orders</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery || statusFilter !== "__all__" 
                  ? "No purchase orders match your filters" 
                  : "Purchase orders can be created from within a job"}
              </p>
            </div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="jt-table-header">
                    <TableHead className="font-medium">PO Number</TableHead>
                    <TableHead className="font-medium">To (Vendor)</TableHead>
                    <TableHead className="font-medium hidden md:table-cell">Job</TableHead>
                    <TableHead className="font-medium hidden lg:table-cell">Delivery Address</TableHead>
                    <TableHead className="font-medium text-right">Total</TableHead>
                    <TableHead className="font-medium hidden sm:table-cell">Delivery Date</TableHead>
                    <TableHead className="font-medium">Status</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPurchaseOrders.map((po, index) => (
                    <TableRow 
                      key={po.id} 
                      className={cn(
                        "table-row-premium cursor-pointer hover:bg-muted/50 transition-colors",
                        `stagger-${Math.min(index + 1, 4)}`
                      )}
                      onClick={() => handleRowClick(po)}
                      data-testid={`row-po-${po.id}`}
                    >
                      <TableCell className="font-medium">
                        <span className="text-primary">{po.poNumber}</span>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{po.vendorName}</div>
                          {po.vendorEmail && (
                            <div className="text-xs text-muted-foreground">{po.vendorEmail}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {po.jobName ? (
                          <span className="text-sm">{po.jobName}</span>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground max-w-[180px] truncate" title={po.deliveryAddress || ""}>
                        {po.deliveryAddress || "-"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(po.total)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {formatDate(po.deliveryDate)}
                      </TableCell>
                      <TableCell>
                        <Badge className={cn("flex items-center gap-1 w-fit", getStatusBadgeClass(po.status))}>
                          {getStatusIcon(po.status)}
                          {getStatusLabel(po.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingPO ? "Edit Purchase Order" : "Create Purchase Order"}</DialogTitle>
            <DialogDescription>
              {editingPO ? "Update the purchase order details below." : "Fill in the details to create a new purchase order."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="vendorName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendor *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger data-testid="select-vendor">
                          <SelectValue placeholder="Select a vendor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {vendors && vendors.length > 0 ? (
                          vendors.map((vendor) => (
                            <SelectItem key={vendor.jobtreadId} value={vendor.name}>
                              {vendor.name}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem value="__no_vendors__" disabled>
                            No vendors available - sync first
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="jobId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job (Optional)</FormLabel>
                    <Select onValueChange={handleJobSelect} value={field.value || "__none__"}>
                      <FormControl>
                        <SelectTrigger data-testid="select-job">
                          <SelectValue placeholder="Select a job" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">No job selected</SelectItem>
                        {jobs?.map((job) => (
                          <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                            {job.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="deliveryAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery Address</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Enter delivery address" 
                        className="resize-none" 
                        {...field} 
                        data-testid="input-delivery-address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="deliveryDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Delivery Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="button-delivery-date"
                          >
                            {field.value ? format(field.value, "PPP") : "Select date"}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="internalNotes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Internal notes (not shown to vendor)" 
                        className="resize-none" 
                        {...field} 
                        data-testid="input-notes"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit"
                >
                  {createMutation.isPending || updateMutation.isPending ? "Saving..." : editingPO ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewingPO} onOpenChange={(open) => !open && setViewingPO(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="text-primary">{viewingPO?.poNumber}</span>
              {viewingPO && (
                <Badge className={cn("ml-2", getStatusBadgeClass(viewingPO.status))}>
                  {getStatusLabel(viewingPO.status)}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              Purchase order details
            </DialogDescription>
          </DialogHeader>
          {viewingPO && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wide">Vendor</label>
                  <p className="font-medium">{viewingPO.vendorName}</p>
                  {viewingPO.vendorEmail && (
                    <p className="text-sm text-muted-foreground">{viewingPO.vendorEmail}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wide">Job</label>
                  <p className="font-medium">{viewingPO.jobName || "-"}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wide">Delivery Date</label>
                  <p className="font-medium">{formatDate(viewingPO.deliveryDate)}</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wide">Total</label>
                  <p className="font-bold text-lg">{formatCurrency(viewingPO.total)}</p>
                </div>
              </div>

              {viewingPO.deliveryAddress && (
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wide">Delivery Address</label>
                  <p className="font-medium">{viewingPO.deliveryAddress}</p>
                </div>
              )}

              {viewingPO.internalNotes && (
                <div>
                  <label className="text-xs text-muted-foreground uppercase tracking-wide">Notes</label>
                  <p className="text-sm">{viewingPO.internalNotes}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                <div>
                  <span>Created: </span>
                  <span>{formatDate(viewingPO.createdAt)}</span>
                </div>
                {viewingPO.sentAt && (
                  <div>
                    <span>Sent: </span>
                    <span>{formatDate(viewingPO.sentAt)}</span>
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setXeroModalPO(viewingPO);
                    setIsXeroModalOpen(true);
                  }}
                  data-testid="button-send-po-to-xero"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Send to Xero
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setViewingPO(null);
                    handleOpenDialog(viewingPO);
                  }}
                  data-testid="button-edit-po"
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={() => {
                    setViewingPO(null);
                    setDeletingPO(viewingPO);
                  }}
                  data-testid="button-delete-po"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingPO} onOpenChange={(open) => !open && setDeletingPO(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Purchase Order</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete PO <strong>{deletingPO?.poNumber}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deletingPO && deleteMutation.mutate(deletingPO.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send to Xero Modal */}
      <SendToXeroModal
        open={isXeroModalOpen}
        onOpenChange={(open) => {
          setIsXeroModalOpen(open);
          if (!open) setXeroModalPO(null);
        }}
        defaultDocumentType="purchase_order"
        contactName={xeroModalPO?.vendorName || ""}
        contactType="vendor"
        reference={xeroModalPO?.poNumber || ""}
        lineItems={
          xeroModalItems?.map((item): XeroLineItem => ({
            description: item.description,
            quantity: item.quantity,
            unitAmount: item.unitPrice,
          })) || []
        }
        onSuccess={() => {
          toast({
            title: "Purchase Order sent to Xero",
            description: "The PO has been created as a draft in Xero. You can finalize and send it from there.",
          });
          setViewingPO(null);
        }}
      />
    </div>
  );
}
