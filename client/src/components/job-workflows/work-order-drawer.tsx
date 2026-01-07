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
  ClipboardList,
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
import type { WorkOrder, Vendor } from "@shared/schema";

interface WorkOrderDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobName: string;
}

const woFormSchema = z.object({
  vendorId: z.string().min(1, "Vendor/Subcontractor is required"),
  number: z.string().min(1, "Work order number is required"),
  scope: z.string().min(1, "Scope of work is required"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type WOFormData = z.infer<typeof woFormSchema>;

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "completed":
      return "default";
    case "in_progress":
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
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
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

export function WorkOrderDrawer({
  open,
  onOpenChange,
  jobId,
  jobName,
}: WorkOrderDrawerProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [showForm, setShowForm] = useState(false);

  const messageVendorMutation = useMutation({
    mutationFn: async (wo: WorkOrder) => {
      const vendor = vendors?.find(v => String(v.id) === wo.vendorId || v.id === wo.vendorId);
      const vendorDisplayName = vendor?.name || `Vendor ${wo.vendorId}`;
      const response = await apiRequest("POST", "/api/message-threads", {
        jobId: String(jobId),
        threadType: "vendor_wo",
        workOrderId: wo.id,
        vendorId: wo.vendorId,
        vendorName: vendorDisplayName,
        subject: `WO #${wo.number}`,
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

  const { data: workOrders, isLoading } = useQuery<WorkOrder[]>({
    queryKey: ["/api/jobs", jobId, "work-orders"],
    enabled: open,
  });

  const { data: vendors } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
    enabled: open,
  });

  const form = useForm<WOFormData>({
    resolver: zodResolver(woFormSchema),
    defaultValues: {
      vendorId: "",
      number: "",
      scope: "",
      startDate: "",
      endDate: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: WOFormData) => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/work-orders`, {
        vendorId: data.vendorId,
        number: data.number || `WO-${Date.now()}`,
        scope: data.scope,
        startTarget: data.startDate ? new Date(data.startDate).toISOString() : null,
        finishTarget: data.endDate ? new Date(data.endDate).toISOString() : null,
        status: "draft",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "work-orders"] });
      setShowForm(false);
      form.reset();
      toast({
        title: "Work Order Created",
        description: "New work order has been created for this job.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create work order.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: WOFormData) => {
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
              <ClipboardList className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <SheetTitle className="text-left">Work Orders</SheetTitle>
              <p className="text-sm text-muted-foreground text-left">{jobName}</p>
            </div>
          </div>
        </SheetHeader>

        <div className="py-6 space-y-6">
          {!showForm ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Job Work Orders</h3>
                <Button
                  size="sm"
                  onClick={() => setShowForm(true)}
                  data-testid="button-new-wo"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  New Work Order
                </Button>
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : workOrders && workOrders.length > 0 ? (
                <div className="space-y-3">
                  {workOrders.map((wo) => (
                    <Card
                      key={wo.id}
                      className="hover-elevate"
                      data-testid={`card-wo-${wo.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center shrink-0">
                              <FileText className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate" data-testid={`text-wo-title-${wo.id}`}>
                                {wo.number || `WO-${wo.id}`}
                              </p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <Badge
                                  variant={getStatusBadgeVariant(wo.status || "draft")}
                                  className="text-xs"
                                >
                                  {wo.status === "sent" && <Send className="h-3 w-3 mr-1" />}
                                  {wo.status === "completed" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                  {wo.status === "in_progress" && <Clock className="h-3 w-3 mr-1" />}
                                  {getStatusLabel(wo.status || "draft")}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {formatDate(wo.createdAt)}
                                </span>
                              </div>
                              {wo.scope && (
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                  {wo.scope}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => messageVendorMutation.mutate(wo)}
                              disabled={messageVendorMutation.isPending}
                              data-testid={`button-message-wo-${wo.id}`}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                            <Link href={`/work-orders/${wo.id}`}>
                              <Button size="sm" variant="outline" data-testid={`button-view-wo-${wo.id}`}>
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
                      <ClipboardList className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-2">No Work Orders Yet</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mb-4">
                      Create work orders to assign tasks to subcontractors.
                    </p>
                    <Button onClick={() => setShowForm(true)} data-testid="button-create-first-wo">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Work Order
                    </Button>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">New Work Order</h3>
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
                        <FormLabel>Subcontractor/Vendor</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-vendor">
                              <SelectValue placeholder="Select a subcontractor" />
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
                    name="number"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Work Order Number</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., WO-001"
                            {...field}
                            data-testid="input-wo-number"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="scope"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Scope of Work</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Describe the work to be done..."
                            rows={4}
                            {...field}
                            data-testid="input-wo-scope"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="startDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Start Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} data-testid="input-wo-start-date" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="endDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>End Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} data-testid="input-wo-end-date" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setShowForm(false);
                        form.reset();
                      }}
                      data-testid="button-cancel-wo"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={createMutation.isPending}
                      data-testid="button-submit-wo"
                    >
                      {createMutation.isPending ? "Creating..." : "Create Work Order"}
                    </Button>
                  </div>
                </form>
              </Form>

              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground">
                    After creating the work order, you can send it to the subcontractor and track progress.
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
