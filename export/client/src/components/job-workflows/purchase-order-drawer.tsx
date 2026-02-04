import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "wouter";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Package,
  Plus,
  Eye,
  Clock,
  CheckCircle2,
  X,
  Building2,
  FileText,
  Send,
  MessageCircle,
} from "lucide-react";
import { useLocation } from "wouter";
import type { PurchaseOrder, Vendor } from "@shared/schema";

interface PurchaseOrderDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobName: string;
}

const poFormSchema = z.object({
  vendorId: z.string().min(1, "Vendor is required"),
  poNumber: z.string().optional(),
  description: z.string().optional(),
  dueDate: z.string().optional(),
});

type POFormData = z.infer<typeof poFormSchema>;

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "approved":
    case "sent":
      return "default";
    case "draft":
      return "secondary";
    default:
      return "outline";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "sent":
      return "Sent";
    case "approved":
      return "Approved";
    case "received":
      return "Received";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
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

function formatCurrency(amount: number | string | null | undefined): string {
  if (amount == null) return "$0.00";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(num);
}

export function PurchaseOrderDrawer({
  open,
  onOpenChange,
  jobId,
  jobName,
}: PurchaseOrderDrawerProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [showForm, setShowForm] = useState(false);

  const messageVendorMutation = useMutation({
    mutationFn: async (po: PurchaseOrder) => {
      const response = await apiRequest("POST", "/api/message-threads", {
        jobId: String(jobId),
        threadType: "vendor_po",
        purchaseOrderId: po.id,
        vendorId: po.vendorId,
        vendorName: po.vendorName,
        subject: `PO #${po.poNumber || po.id}`,
      });
      return response.json();
    },
    onSuccess: (thread) => {
      onOpenChange(false);
      setLocation(`/messages?thread=${thread.id}`);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to start conversation.",
        variant: "destructive",
      });
    },
  });

  const { data: purchaseOrders, isLoading } = useQuery<PurchaseOrder[]>({
    queryKey: ["/api/jobs", jobId, "purchase-orders"],
    enabled: open,
  });

  const { data: vendors } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
    enabled: open && showForm,
  });

  const form = useForm<POFormData>({
    resolver: zodResolver(poFormSchema),
    defaultValues: {
      vendorId: "",
      poNumber: "",
      description: "",
      dueDate: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: POFormData) => {
      const selectedVendor = vendors?.find(v => String(v.id) === data.vendorId);
      const response = await apiRequest("POST", `/api/jobs/${jobId}/purchase-orders`, {
        vendorId: data.vendorId,
        vendorName: selectedVendor?.name || "Unknown Vendor",
        poNumber: data.poNumber || undefined,
        deliveryNotes: data.description || undefined,
        deliveryDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
        status: "draft",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "purchase-orders"] });
      setShowForm(false);
      form.reset();
      toast({
        title: "Purchase Order Created",
        description: "New PO has been created for this job.",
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

  const handleSubmit = (data: POFormData) => {
    createMutation.mutate(data);
  };

  const handleClose = () => {
    setShowForm(false);
    form.reset();
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
              <Package className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <SheetTitle className="text-left">Purchase Orders</SheetTitle>
              <p className="text-sm text-muted-foreground text-left">{jobName}</p>
            </div>
          </div>
        </SheetHeader>

        <div className="py-6 space-y-6">
          {!showForm ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Job Purchase Orders</h3>
                <Button
                  size="sm"
                  onClick={() => setShowForm(true)}
                  data-testid="button-new-po"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  New PO
                </Button>
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : purchaseOrders && purchaseOrders.length > 0 ? (
                <div className="space-y-3">
                  {purchaseOrders.map((po) => (
                    <Card
                      key={po.id}
                      className="hover-elevate"
                      data-testid={`card-po-${po.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center shrink-0">
                              <FileText className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate" data-testid={`text-po-number-${po.id}`}>
                                {po.poNumber || `PO-${po.id}`}
                              </p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <Badge
                                  variant={getStatusBadgeVariant(po.status || "draft")}
                                  className="text-xs"
                                >
                                  {po.status === "sent" && <Send className="h-3 w-3 mr-1" />}
                                  {po.status === "approved" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                  {po.status === "draft" && <Clock className="h-3 w-3 mr-1" />}
                                  {getStatusLabel(po.status || "draft")}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {formatDate(po.createdAt)}
                                </span>
                              </div>
                              <p className="text-sm font-medium mt-1">
                                {formatCurrency(po.total)}
                              </p>
                              {po.deliveryNotes && (
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                  {po.deliveryNotes}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => messageVendorMutation.mutate(po)}
                              disabled={messageVendorMutation.isPending}
                              data-testid={`button-message-po-${po.id}`}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                            <Link href={`/purchase-orders/${po.id}`}>
                              <Button size="sm" variant="outline" data-testid={`button-view-po-${po.id}`}>
                                <Eye className="h-4 w-4 mr-1" />
                                Open
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                      <Package className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-2">No Purchase Orders Yet</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mb-4">
                      Create purchase orders to track material orders for this job.
                    </p>
                    <Button onClick={() => setShowForm(true)} data-testid="button-create-first-po">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Purchase Order
                    </Button>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">New Purchase Order</h3>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    form.reset();
                  }}
                  data-testid="button-cancel-form"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="vendorId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Vendor</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-vendor">
                              <SelectValue placeholder="Select a vendor" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {vendors?.map((vendor) => (
                              <SelectItem key={vendor.id} value={String(vendor.id)}>
                                <div className="flex items-center gap-2">
                                  <Building2 className="h-4 w-4" />
                                  {vendor.name}
                                </div>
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
                    name="poNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>PO Number (Optional)</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Auto-generated if blank"
                            {...field}
                            data-testid="input-po-number"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description (Optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="What is this PO for?"
                            rows={3}
                            {...field}
                            data-testid="input-po-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="dueDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Due Date (Optional)</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} data-testid="input-po-due-date" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setShowForm(false);
                        form.reset();
                      }}
                      data-testid="button-cancel-po"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={createMutation.isPending}
                      data-testid="button-submit-po"
                    >
                      {createMutation.isPending ? "Creating..." : "Create PO"}
                    </Button>
                  </div>
                </form>
              </Form>

              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground">
                    After creating the PO, you can add line items and send it to the vendor.
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
