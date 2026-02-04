import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Building2,
  MapPin,
  Briefcase,
  ClipboardList,
  ShoppingCart,
  FileText,
  Receipt,
  Shield,
  CreditCard,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Upload,
  Download,
  ExternalLink,
  Send,
} from "lucide-react";

const MOCK_VENDOR_ID = "vendor-demo-123";
const MOCK_VENDOR_NAME = "ABC Plumbing Services";

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getAccessLevelVariant(level: string): "default" | "secondary" | "outline" {
  switch (level) {
    case "full":
      return "default";
    case "limited":
      return "secondary";
    default:
      return "outline";
  }
}

function getWorkOrderStatusVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "completed":
      return "default";
    case "in_progress":
    case "accepted":
      return "secondary";
    case "sent":
      return "outline";
    default:
      return "outline";
  }
}

function getPOStatusVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "acknowledged":
    case "received":
      return "default";
    case "sent":
      return "secondary";
    default:
      return "outline";
  }
}

function getBillStatusVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "paid":
      return "default";
    case "approved":
      return "secondary";
    case "rejected":
      return "destructive";
    default:
      return "outline";
  }
}

function getComplianceStatusVariant(status: string): "default" | "secondary" | "destructive" {
  switch (status) {
    case "valid":
      return "default";
    case "expired":
      return "destructive";
    default:
      return "secondary";
  }
}

function getPaymentStatusVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "posted":
      return "default";
    case "draft":
      return "secondary";
    case "void":
      return "destructive";
    default:
      return "outline";
  }
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: typeof FileText; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
      <Icon className="h-12 w-12 mb-4 opacity-40" />
      <p className="font-medium text-base">{title}</p>
      <p className="text-sm mt-1">{description}</p>
    </div>
  );
}

interface JobAccess {
  id: string;
  jobId: string;
  jobName: string;
  jobAddress: string;
  accessLevel: string;
  grantedAt: string;
}

interface WorkOrder {
  id: number;
  number: string;
  jobId: string;
  jobName: string;
  scope: string;
  status: string;
  issuedAt: string;
  dueAt: string | null;
  total: number;
}

interface PurchaseOrder {
  id: number;
  number: string;
  jobId: string;
  jobName: string;
  status: string;
  total: number;
  issuedAt: string;
  lineItems: Array<{ description: string; quantity: number; unitPrice: number; total: number }>;
}

interface VendorBill {
  id: number;
  number: string;
  jobId: string;
  jobName: string;
  description: string;
  status: string;
  total: number;
  submittedAt: string;
  lineItems: Array<{ description: string; amount: number; sourceType: string; sourceId: string }>;
}

interface ComplianceDoc {
  id: number;
  type: string;
  fileName: string;
  expiryDate: string | null;
  status: string;
  uploadedAt: string;
}

interface PaymentAllocation {
  billId: number | undefined;
  billNumber: string;
  amountApplied: number;
}

interface PaymentRemittance {
  id: number;
  sentAt: string | null;
  sentVia: string | null;
  recipientEmail: string | null;
  pdfFilePath: string | null;
}

interface VendorPayment {
  id: number;
  paymentDate: string;
  amountTotal: number;
  method: string;
  paymentReference: string | null;
  status: string;
  billNumbers: string[];
  allocations: PaymentAllocation[];
  remittances: PaymentRemittance[];
}

function JobsTab({ vendorId }: { vendorId: string }) {
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const { data: jobAccess, isLoading } = useQuery<JobAccess[]>({
    queryKey: ["/api/vendors", vendorId, "job-access"],
  });

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!jobAccess || jobAccess.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title="No Jobs Assigned"
        description="You don't have access to any jobs yet. Contact your project manager."
      />
    );
  }

  return (
    <div className="space-y-3">
      {jobAccess.map((job) => (
        <Collapsible
          key={job.id}
          open={expandedJobId === job.id}
          onOpenChange={(open) => setExpandedJobId(open ? job.id : null)}
        >
          <Card data-testid={`card-job-${job.id}`}>
            <CollapsibleTrigger className="w-full">
              <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-sm font-medium truncate">{job.jobName}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {job.jobAddress || "No address"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={getAccessLevelVariant(job.accessLevel)}>
                    {job.accessLevel}
                  </Badge>
                  {expandedJobId === job.id ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 border-t">
                <div className="pt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Job ID</p>
                      <p className="text-sm font-medium">{job.jobId}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Access Granted</p>
                      <p className="text-sm">{formatDate(job.grantedAt)}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Full Address</p>
                    <p className="text-sm">{job.jobAddress || "Not specified"}</p>
                  </div>
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      ))}
    </div>
  );
}

function WorkOrdersTab({ vendorId }: { vendorId: string }) {
  const { toast } = useToast();

  const { data: workOrders, isLoading } = useQuery<WorkOrder[]>({
    queryKey: ["/api/vendors", vendorId, "work-orders"],
  });

  const acceptMutation = useMutation({
    mutationFn: async (workOrderId: number) => {
      const res = await apiRequest("PATCH", `/api/work-orders/${workOrderId}`, {
        status: "accepted",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendors", vendorId, "work-orders"] });
      toast({
        title: "Work Order Accepted",
        description: "You have accepted this work order.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to accept work order",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!workOrders || workOrders.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No Work Orders"
        description="You don't have any work orders assigned yet."
      />
    );
  }

  return (
    <div className="space-y-3">
      {workOrders.map((wo) => (
        <Card key={wo.id} data-testid={`card-work-order-${wo.id}`}>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="min-w-0 flex-1">
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-primary shrink-0" />
                  WO #{wo.number}
                </CardTitle>
                <CardDescription className="mt-1">{wo.jobName}</CardDescription>
              </div>
              <Badge variant={getWorkOrderStatusVariant(wo.status)}>
                {wo.status.replace("_", " ")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Scope of Work</p>
                <p className="text-sm line-clamp-3">{wo.scope}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  Issued: {formatDate(wo.issuedAt)}
                </div>
                {wo.dueAt && (
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Due: {formatDate(wo.dueAt)}
                  </div>
                )}
                <p className="font-semibold text-primary">{formatCurrency(wo.total)}</p>
              </div>
              {wo.status === "sent" && (
                <Button
                  size="sm"
                  onClick={() => acceptMutation.mutate(wo.id)}
                  disabled={acceptMutation.isPending}
                  data-testid={`button-accept-wo-${wo.id}`}
                >
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  Accept Work Order
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function PurchaseOrdersTab({ vendorId }: { vendorId: string }) {
  const { toast } = useToast();
  const [expandedPOId, setExpandedPOId] = useState<number | null>(null);

  const { data: purchaseOrders, isLoading } = useQuery<PurchaseOrder[]>({
    queryKey: ["/api/vendors", vendorId, "purchase-orders"],
  });

  const acknowledgeMutation = useMutation({
    mutationFn: async (poId: number) => {
      const res = await apiRequest("PATCH", `/api/purchase-orders/${poId}`, {
        status: "acknowledged",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendors", vendorId, "purchase-orders"] });
      toast({
        title: "PO Acknowledged",
        description: "Purchase order has been acknowledged.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to acknowledge PO",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!purchaseOrders || purchaseOrders.length === 0) {
    return (
      <EmptyState
        icon={ShoppingCart}
        title="No Purchase Orders"
        description="You don't have any purchase orders yet."
      />
    );
  }

  return (
    <div className="space-y-3">
      {purchaseOrders.map((po) => (
        <Collapsible
          key={po.id}
          open={expandedPOId === po.id}
          onOpenChange={(open) => setExpandedPOId(open ? po.id : null)}
        >
          <Card data-testid={`card-po-${po.id}`}>
            <CollapsibleTrigger className="w-full">
              <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                    <ShoppingCart className="h-5 w-5 text-primary" />
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-sm font-medium">PO #{po.number}</p>
                    <p className="text-xs text-muted-foreground">{po.jobName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(po.total)}</p>
                    <Badge variant={getPOStatusVariant(po.status)}>{po.status}</Badge>
                  </div>
                  {expandedPOId === po.id ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 border-t">
                <div className="pt-4 space-y-4">
                  <div className="text-sm text-muted-foreground">
                    Issued: {formatDate(po.issuedAt)}
                  </div>
                  {po.lineItems && po.lineItems.length > 0 && (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Description</TableHead>
                          <TableHead className="text-right">Qty</TableHead>
                          <TableHead className="text-right">Unit Price</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {po.lineItems.map((item, index) => (
                          <TableRow key={index}>
                            <TableCell>{item.description}</TableCell>
                            <TableCell className="text-right">{item.quantity}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.unitPrice)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.total)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  {po.status === "sent" && (
                    <Button
                      size="sm"
                      onClick={() => acknowledgeMutation.mutate(po.id)}
                      disabled={acknowledgeMutation.isPending}
                      data-testid={`button-acknowledge-po-${po.id}`}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1" />
                      Acknowledge PO
                    </Button>
                  )}
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      ))}
    </div>
  );
}

const billLineItemSchema = z.object({
  description: z.string().min(1, "Description is required"),
  amount: z.number().min(0.01, "Amount must be greater than 0"),
  sourceType: z.enum(["budget_item", "change_order_item"]),
  sourceId: z.string().min(1, "Source ID is required"),
});

const submitBillSchema = z.object({
  jobId: z.string().min(1, "Job is required"),
  billNumber: z.string().min(1, "Bill number is required"),
  description: z.string().optional(),
  lineItems: z.array(billLineItemSchema).min(1, "At least one line item is required"),
});

type SubmitBillForm = z.infer<typeof submitBillSchema>;

function SubmitBillTab({ vendorId }: { vendorId: string }) {
  const { toast } = useToast();

  const { data: jobAccess } = useQuery<JobAccess[]>({
    queryKey: ["/api/vendors", vendorId, "job-access"],
  });

  const form = useForm<SubmitBillForm>({
    resolver: zodResolver(submitBillSchema),
    defaultValues: {
      jobId: "",
      billNumber: "",
      description: "",
      lineItems: [{ description: "", amount: 0, sourceType: "budget_item", sourceId: "" }],
    },
  });

  const lineItems = form.watch("lineItems");
  const total = lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);

  const submitMutation = useMutation({
    mutationFn: async (data: SubmitBillForm) => {
      const res = await apiRequest("POST", "/api/vendor-bills", {
        ...data,
        vendorId,
        total,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendors", vendorId, "vendor-bills"] });
      form.reset();
      toast({
        title: "Bill Submitted",
        description: "Your bill has been submitted for review.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit bill",
        variant: "destructive",
      });
    },
  });

  const addLineItem = () => {
    const currentItems = form.getValues("lineItems");
    form.setValue("lineItems", [
      ...currentItems,
      { description: "", amount: 0, sourceType: "budget_item", sourceId: "" },
    ]);
  };

  const removeLineItem = (index: number) => {
    const currentItems = form.getValues("lineItems");
    if (currentItems.length > 1) {
      form.setValue(
        "lineItems",
        currentItems.filter((_, i) => i !== index)
      );
    }
  };

  const onSubmit = (data: SubmitBillForm) => {
    submitMutation.mutate(data);
  };

  return (
    <Card data-testid="card-submit-bill">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-primary" />
          Submit New Bill
        </CardTitle>
        <CardDescription>
          Submit a bill for work completed. Include all relevant line items.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="jobId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-bill-job">
                          <SelectValue placeholder="Select a job" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {jobAccess?.map((job) => (
                          <SelectItem key={job.jobId} value={job.jobId}>
                            {job.jobName}
                          </SelectItem>
                        )) || (
                          <SelectItem value="demo-job">Demo Job</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="billNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bill Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="INV-001"
                        {...field}
                        data-testid="input-bill-number"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Brief description of the work completed..."
                      {...field}
                      data-testid="input-bill-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <FormLabel>Line Items</FormLabel>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addLineItem}
                  data-testid="button-add-line-item"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Item
                </Button>
              </div>

              {lineItems.map((_, index) => (
                <Card key={index} className="p-4">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <FormField
                      control={form.control}
                      name={`lineItems.${index}.description`}
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel className="text-xs">Description</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Work description"
                              {...field}
                              data-testid={`input-line-item-desc-${index}`}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`lineItems.${index}.amount`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs">Amount</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              {...field}
                              onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                              data-testid={`input-line-item-amount-${index}`}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex items-end gap-2">
                      <FormField
                        control={form.control}
                        name={`lineItems.${index}.sourceType`}
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormLabel className="text-xs">Source Type</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid={`select-line-item-source-type-${index}`}>
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="budget_item">Budget Item</SelectItem>
                                <SelectItem value="change_order_item">Change Order</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {lineItems.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLineItem(index)}
                          data-testid={`button-remove-line-item-${index}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>

                    <FormField
                      control={form.control}
                      name={`lineItems.${index}.sourceId`}
                      render={({ field }) => (
                        <FormItem className="sm:col-span-4">
                          <FormLabel className="text-xs">Source ID</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter budget item or change order ID"
                              {...field}
                              data-testid={`input-line-item-source-id-${index}`}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </Card>
              ))}
            </div>

            <div className="flex items-center justify-between pt-4 border-t">
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold text-primary" data-testid="text-bill-total">
                  {formatCurrency(total)}
                </p>
              </div>
              <Button
                type="submit"
                disabled={submitMutation.isPending}
                data-testid="button-submit-bill"
              >
                <Send className="h-4 w-4 mr-1" />
                Submit Bill
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function MyBillsTab({ vendorId }: { vendorId: string }) {
  const [expandedBillId, setExpandedBillId] = useState<number | null>(null);

  const { data: bills, isLoading } = useQuery<VendorBill[]>({
    queryKey: ["/api/vendors", vendorId, "vendor-bills"],
  });

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!bills || bills.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title="No Bills Submitted"
        description="You haven't submitted any bills yet."
      />
    );
  }

  return (
    <div className="space-y-3">
      {bills.map((bill) => (
        <Collapsible
          key={bill.id}
          open={expandedBillId === bill.id}
          onOpenChange={(open) => setExpandedBillId(open ? bill.id : null)}
        >
          <Card data-testid={`card-bill-${bill.id}`}>
            <CollapsibleTrigger className="w-full">
              <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                    <Receipt className="h-5 w-5 text-primary" />
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-sm font-medium">Bill #{bill.number}</p>
                    <p className="text-xs text-muted-foreground">{bill.jobName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(bill.total)}</p>
                    <Badge variant={getBillStatusVariant(bill.status)}>{bill.status}</Badge>
                  </div>
                  {expandedBillId === bill.id ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0 border-t">
                <div className="pt-4 space-y-4">
                  <div className="text-sm text-muted-foreground">
                    Submitted: {formatDate(bill.submittedAt)}
                  </div>
                  {bill.description && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Description</p>
                      <p className="text-sm">{bill.description}</p>
                    </div>
                  )}
                  {bill.lineItems && bill.lineItems.length > 0 && (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Description</TableHead>
                          <TableHead>Source</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {bill.lineItems.map((item, index) => (
                          <TableRow key={index}>
                            <TableCell>{item.description}</TableCell>
                            <TableCell>
                              <Badge variant="outline">
                                {item.sourceType.replace("_", " ")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      ))}
    </div>
  );
}

function ComplianceDocsTab({ vendorId }: { vendorId: string }) {
  const { toast } = useToast();

  const { data: docs, isLoading } = useQuery<ComplianceDoc[]>({
    queryKey: ["/api/vendors", vendorId, "compliance-docs"],
  });

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  return (
    <div className="space-y-6">
      <Card data-testid="card-upload-compliance">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="h-4 w-4 text-primary" />
            Upload New Document
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="border-2 border-dashed rounded-md p-8 text-center">
            <Shield className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-sm text-muted-foreground mb-3">
              Drag and drop files here, or click to browse
            </p>
            <Button
              variant="outline"
              onClick={() => {
                toast({
                  title: "Upload",
                  description: "File upload functionality coming soon.",
                });
              }}
              data-testid="button-upload-doc"
            >
              <Upload className="h-4 w-4 mr-1" />
              Select Files
            </Button>
          </div>
        </CardContent>
      </Card>

      <div>
        <h3 className="text-sm font-semibold mb-3">Uploaded Documents</h3>
        {!docs || docs.length === 0 ? (
          <EmptyState
            icon={Shield}
            title="No Documents Uploaded"
            description="Upload compliance documents such as insurance certificates and licenses."
          />
        ) : (
          <div className="space-y-3">
            {docs.map((doc) => (
              <Card key={doc.id} data-testid={`card-compliance-doc-${doc.id}`}>
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{doc.type}</p>
                      <p className="text-xs text-muted-foreground">{doc.fileName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      {doc.expiryDate && (
                        <p className="text-xs text-muted-foreground">
                          Expires: {formatDate(doc.expiryDate)}
                        </p>
                      )}
                      <Badge variant={getComplianceStatusVariant(doc.status)}>
                        {doc.status}
                      </Badge>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        toast({
                          title: "Download",
                          description: "Document download coming soon.",
                        });
                      }}
                      data-testid={`button-download-doc-${doc.id}`}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PaymentsTab({ vendorId }: { vendorId: string }) {
  const { toast } = useToast();
  const [expandedPaymentId, setExpandedPaymentId] = useState<number | null>(null);

  const { data: payments, isLoading } = useQuery<VendorPayment[]>({
    queryKey: ["/api/vendors", vendorId, "payments"],
  });

  const handleRemittanceDownload = async (remittanceId: number) => {
    try {
      const res = await fetch(`/api/remittances/${remittanceId}/download`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to get download URL");
      }
      const data = await res.json();
      
      // Open the download URL in a new tab
      window.open(data.url, "_blank");
      
      toast({
        title: "Download Started",
        description: `Downloading ${data.filename}`,
      });
    } catch (error) {
      toast({
        title: "Download Failed",
        description: error instanceof Error ? error.message : "Failed to download remittance",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!payments || payments.length === 0) {
    return (
      <EmptyState
        icon={CreditCard}
        title="No Payments Yet"
        description="Payment history will appear here once payments are processed."
      />
    );
  }

  // Calculate summary totals
  const totalPaymentsReceived = payments.reduce((sum, p) => sum + (p.amountTotal || 0), 0);
  const totalRemittances = payments.reduce((sum, p) => sum + (p.remittances?.length || 0), 0);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card data-testid="card-payments-summary-total">
          <CardContent className="flex items-center gap-4 py-4">
            <div className="h-12 w-12 rounded-md bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CreditCard className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Payments Received</p>
              <p className="text-2xl font-semibold" data-testid="text-total-payments">{formatCurrency(totalPaymentsReceived)}</p>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-payments-summary-remittances">
          <CardContent className="flex items-center gap-4 py-4">
            <div className="h-12 w-12 rounded-md bg-primary/10 flex items-center justify-center">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Remittances</p>
              <p className="text-2xl font-semibold" data-testid="text-total-remittances">{totalRemittances}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payments List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Payment History</h3>
        {payments.map((payment) => (
          <Collapsible
            key={payment.id}
            open={expandedPaymentId === payment.id}
            onOpenChange={(open) => setExpandedPaymentId(open ? payment.id : null)}
          >
            <Card data-testid={`card-payment-${payment.id}`}>
              <CollapsibleTrigger className="w-full">
                <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-10 w-10 rounded-md bg-green-100 dark:bg-green-900/30 flex items-center justify-center shrink-0">
                      <CreditCard className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <div className="text-left min-w-0">
                      <p className="text-sm font-medium" data-testid={`text-payment-amount-${payment.id}`}>
                        {formatCurrency(payment.amountTotal)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(payment.paymentDate)} via {payment.method?.replace("_", " ")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Badge 
                      variant={getPaymentStatusVariant(payment.status)}
                      data-testid={`badge-payment-status-${payment.id}`}
                    >
                      {payment.status}
                    </Badge>
                    {expandedPaymentId === payment.id ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="pt-0 border-t">
                  <div className="pt-4 space-y-4">
                    {/* Payment Details */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-muted-foreground">Payment Reference</p>
                        <p className="text-sm font-medium" data-testid={`text-payment-ref-${payment.id}`}>
                          {payment.paymentReference || "N/A"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Payment Method</p>
                        <p className="text-sm">{payment.method?.replace("_", " ") || "N/A"}</p>
                      </div>
                    </div>

                    {/* Bills Paid Section */}
                    {payment.allocations && payment.allocations.length > 0 && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-2">Bills Paid</p>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Bill Number</TableHead>
                              <TableHead className="text-right">Amount Applied</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {payment.allocations.map((allocation, index) => (
                              <TableRow key={index} data-testid={`row-allocation-${payment.id}-${index}`}>
                                <TableCell className="font-medium">{allocation.billNumber}</TableCell>
                                <TableCell className="text-right">{formatCurrency(allocation.amountApplied)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}

                    {/* Remittances Section */}
                    {payment.remittances && payment.remittances.length > 0 && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-2">Remittance History</p>
                        <div className="space-y-2">
                          {payment.remittances.map((remittance) => (
                            <div
                              key={remittance.id}
                              className="flex items-center justify-between p-3 bg-muted/50 rounded-md"
                              data-testid={`remittance-${remittance.id}`}
                            >
                              <div className="flex items-center gap-3">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                <div>
                                  <p className="text-sm">
                                    Sent {remittance.sentAt ? formatDate(remittance.sentAt) : "Pending"}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {remittance.sentVia ? `Via ${remittance.sentVia}` : ""}
                                    {remittance.recipientEmail ? ` to ${remittance.recipientEmail}` : ""}
                                  </p>
                                </div>
                              </div>
                              {remittance.pdfFilePath && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemittanceDownload(remittance.id);
                                  }}
                                  data-testid={`button-download-remittance-${remittance.id}`}
                                >
                                  <Download className="h-4 w-4 mr-1" />
                                  Download PDF
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* No allocations or remittances */}
                    {(!payment.allocations || payment.allocations.length === 0) && 
                     (!payment.remittances || payment.remittances.length === 0) && (
                      <p className="text-sm text-muted-foreground">No additional details available.</p>
                    )}
                  </div>
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        ))}
      </div>
    </div>
  );
}

export default function VendorPortalPage() {
  const [activeTab, setActiveTab] = useState("jobs");

  return (
    <div className="min-h-screen bg-background relative">
      {/* Ambient background orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-40 left-[15%] w-80 h-80 bg-accent/5 rounded-full blur-3xl floating-orb" />
        <div className="absolute bottom-20 right-[10%] w-96 h-96 bg-primary/5 rounded-full blur-3xl floating-orb" style={{ animationDelay: '-4s' }} />
      </div>
      
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-40 glass-subtle">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center icon-glow-primary">
              <Briefcase className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-shimmer" data-testid="text-vendor-portal-title">
                Vendor Portal
              </h1>
              <p className="text-sm text-muted-foreground" data-testid="text-vendor-welcome">
                Welcome, {MOCK_VENDOR_NAME}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="w-full flex-wrap h-auto gap-1 p-1" data-testid="tabs-vendor-portal">
            <TabsTrigger value="jobs" data-testid="tab-jobs">
              <Building2 className="h-4 w-4 mr-1.5" />
              Jobs
            </TabsTrigger>
            <TabsTrigger value="work-orders" data-testid="tab-work-orders">
              <ClipboardList className="h-4 w-4 mr-1.5" />
              Work Orders
            </TabsTrigger>
            <TabsTrigger value="purchase-orders" data-testid="tab-purchase-orders">
              <ShoppingCart className="h-4 w-4 mr-1.5" />
              Purchase Orders
            </TabsTrigger>
            <TabsTrigger value="submit-bill" data-testid="tab-submit-bill">
              <Receipt className="h-4 w-4 mr-1.5" />
              Submit Bill
            </TabsTrigger>
            <TabsTrigger value="my-bills" data-testid="tab-my-bills">
              <FileText className="h-4 w-4 mr-1.5" />
              My Bills
            </TabsTrigger>
            <TabsTrigger value="compliance" data-testid="tab-compliance">
              <Shield className="h-4 w-4 mr-1.5" />
              Compliance
            </TabsTrigger>
            <TabsTrigger value="payments" data-testid="tab-payments">
              <CreditCard className="h-4 w-4 mr-1.5" />
              Payments
            </TabsTrigger>
          </TabsList>

          <TabsContent value="jobs" data-testid="content-jobs">
            <JobsTab vendorId={MOCK_VENDOR_ID} />
          </TabsContent>

          <TabsContent value="work-orders" data-testid="content-work-orders">
            <WorkOrdersTab vendorId={MOCK_VENDOR_ID} />
          </TabsContent>

          <TabsContent value="purchase-orders" data-testid="content-purchase-orders">
            <PurchaseOrdersTab vendorId={MOCK_VENDOR_ID} />
          </TabsContent>

          <TabsContent value="submit-bill" data-testid="content-submit-bill">
            <SubmitBillTab vendorId={MOCK_VENDOR_ID} />
          </TabsContent>

          <TabsContent value="my-bills" data-testid="content-my-bills">
            <MyBillsTab vendorId={MOCK_VENDOR_ID} />
          </TabsContent>

          <TabsContent value="compliance" data-testid="content-compliance">
            <ComplianceDocsTab vendorId={MOCK_VENDOR_ID} />
          </TabsContent>

          <TabsContent value="payments" data-testid="content-payments">
            <PaymentsTab vendorId={MOCK_VENDOR_ID} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
