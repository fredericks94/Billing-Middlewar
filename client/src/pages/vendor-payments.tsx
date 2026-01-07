import { useState, useMemo, useEffect } from "react";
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
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { 
  DollarSign, 
  Plus, 
  Pencil, 
  Search, 
  Check,
  Clock,
  X,
  Eye,
  CalendarIcon,
  Send,
  FileText,
  Ban,
  Trash2,
  Minus,
  Receipt,
  ArrowLeft
} from "lucide-react";
import { Link, useLocation } from "wouter";
import type { VendorPayment, InsertVendorPayment, VendorPaymentAllocation, VendorBill, VendorRemittance, JobtreadVendorCached, JobtreadVendorBill } from "@shared/schema";

interface Deduction {
  id: string;
  reason: string;
  amount: number;
}

const paymentFormSchema = z.object({
  vendorId: z.string().min(1, "Vendor is required"),
  paymentDate: z.date({ required_error: "Payment date is required" }),
  amountTotal: z.number().min(0.01, "Amount must be greater than 0"),
  method: z.enum(["bank_transfer", "cash", "cheque", "other"]),
  paymentReference: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentFormSchema>;

const allocationFormSchema = z.object({
  vendorBillId: z.number().min(1, "Bill is required"),
  amountApplied: z.number().min(0.01, "Amount must be greater than 0"),
});

type AllocationFormData = z.infer<typeof allocationFormSchema>;

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "posted":
      return "badge-gradient-success";
    case "draft":
      return "badge-gradient-muted";
    case "void":
      return "badge-gradient-destructive";
    default:
      return "badge-gradient-muted";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "posted":
      return "Posted";
    case "void":
      return "Void";
    default:
      return status;
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case "posted":
      return <Check className="h-3 w-3" />;
    case "void":
      return <Ban className="h-3 w-3" />;
    case "draft":
    default:
      return <Pencil className="h-3 w-3" />;
  }
}

function getMethodLabel(method: string): string {
  switch (method) {
    case "bank_transfer":
      return "Bank Transfer";
    case "cash":
      return "Cash";
    case "cheque":
      return "Cheque";
    case "other":
      return "Other";
    default:
      return method;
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

type PaymentWithAllocations = VendorPayment & { 
  allocations?: VendorPaymentAllocation[];
};

export default function VendorPaymentsPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<VendorPayment | null>(null);
  const [viewingPayment, setViewingPayment] = useState<PaymentWithAllocations | null>(null);
  const [allocationDialogOpen, setAllocationDialogOpen] = useState(false);
  const [deletingAllocationId, setDeletingAllocationId] = useState<number | null>(null);
  const [voidingPayment, setVoidingPayment] = useState<VendorPayment | null>(null);
  
  const [selectedVendorIdForCreate, setSelectedVendorIdForCreate] = useState<string>("");
  const [selectedBillIds, setSelectedBillIds] = useState<Set<number>>(new Set());
  const [deductions, setDeductions] = useState<Deduction[]>([]);
  const [newDeductionReason, setNewDeductionReason] = useState("");
  const [newDeductionAmount, setNewDeductionAmount] = useState("");

  const { data: payments, isLoading } = useQuery<VendorPayment[]>({
    queryKey: ["/api/vendor-payments"],
  });

  const { data: vendors } = useQuery<JobtreadVendorCached[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
  });

  const { data: paymentDetails, refetch: refetchPaymentDetails } = useQuery<PaymentWithAllocations>({
    queryKey: ["/api/vendor-payments", viewingPayment?.id],
    enabled: !!viewingPayment?.id,
  });

  const { data: remittances } = useQuery<VendorRemittance[]>({
    queryKey: ["/api/vendor-payments", viewingPayment?.id, "remittances"],
    enabled: !!viewingPayment?.id,
  });

  const { data: vendorBills } = useQuery<VendorBill[]>({
    queryKey: ["/api/vendors", viewingPayment?.vendorId, "vendor-bills"],
    enabled: !!viewingPayment?.vendorId,
  });
  
  const { data: vendorBillsForCreate = [], isLoading: loadingBillsForCreate } = useQuery<JobtreadVendorBill[]>({
    queryKey: ["/api/jobtread/vendor-bills", selectedVendorIdForCreate],
    queryFn: async () => {
      if (!selectedVendorIdForCreate) return [];
      const res = await fetch(`/api/jobtread/vendor-bills?vendorId=${selectedVendorIdForCreate}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedVendorIdForCreate && isDialogOpen && !editingPayment,
  });

  const unpaidBillsForCreate = useMemo(() => {
    return vendorBillsForCreate.filter(bill => bill.status !== "paid" && bill.total > 0);
  }, [vendorBillsForCreate]);

  const selectedBillsTotal = useMemo(() => {
    return unpaidBillsForCreate
      .filter(bill => selectedBillIds.has(bill.id))
      .reduce((sum, bill) => sum + (bill.total || 0), 0);
  }, [unpaidBillsForCreate, selectedBillIds]);

  const totalDeductions = useMemo(() => {
    return deductions.reduce((sum, d) => sum + d.amount, 0);
  }, [deductions]);

  const finalPaymentAmount = useMemo(() => {
    return Math.max(0, selectedBillsTotal - totalDeductions);
  }, [selectedBillsTotal, totalDeductions]);

  useEffect(() => {
    if (isDialogOpen && !editingPayment) {
      form.setValue("amountTotal", finalPaymentAmount);
    }
  }, [finalPaymentAmount, isDialogOpen, editingPayment]);

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      vendorId: "",
      paymentDate: new Date(),
      amountTotal: 0,
      method: "bank_transfer",
      paymentReference: "",
    },
  });

  const allocationForm = useForm<AllocationFormData>({
    resolver: zodResolver(allocationFormSchema),
    defaultValues: {
      vendorBillId: 0,
      amountApplied: 0,
    },
  });

  interface CreatePaymentPayload extends Partial<InsertVendorPayment> {
    selectedBillIds?: number[];
    deductions?: { reason: string; amount: number }[];
  }

  const createMutation = useMutation({
    mutationFn: async (data: CreatePaymentPayload) => {
      const response = await apiRequest("POST", "/api/vendor-payments", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-payments"] });
      setIsDialogOpen(false);
      form.reset();
      setSelectedBillIds(new Set());
      setDeductions([]);
      setSelectedVendorIdForCreate("");
      toast({
        title: "Payment created",
        description: "New payment has been saved as draft.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create payment.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertVendorPayment> }) => {
      const response = await apiRequest("PATCH", `/api/vendor-payments/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-payments"] });
      setIsDialogOpen(false);
      setEditingPayment(null);
      form.reset();
      toast({
        title: "Payment updated",
        description: "Payment has been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update payment.",
        variant: "destructive",
      });
    },
  });

  const postMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/vendor-payments/${id}/post`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-payments"] });
      refetchPaymentDetails();
      toast({
        title: "Payment posted",
        description: "Payment has been posted successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to post payment.",
        variant: "destructive",
      });
    },
  });

  const voidMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/vendor-payments/${id}/void`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-payments"] });
      refetchPaymentDetails();
      setVoidingPayment(null);
      toast({
        title: "Payment voided",
        description: "Payment has been voided successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to void payment.",
        variant: "destructive",
      });
    },
  });

  const addAllocationMutation = useMutation({
    mutationFn: async ({ paymentId, data }: { paymentId: number; data: AllocationFormData }) => {
      const response = await apiRequest("POST", `/api/vendor-payments/${paymentId}/allocations`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-payments", viewingPayment?.id] });
      refetchPaymentDetails();
      setAllocationDialogOpen(false);
      allocationForm.reset();
      toast({
        title: "Allocation added",
        description: "Bill allocation has been added.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add allocation.",
        variant: "destructive",
      });
    },
  });

  const deleteAllocationMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/vendor-payment-allocations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-payments", viewingPayment?.id] });
      refetchPaymentDetails();
      setDeletingAllocationId(null);
      toast({
        title: "Allocation removed",
        description: "Bill allocation has been removed.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove allocation.",
        variant: "destructive",
      });
    },
  });

  const generateRemittanceMutation = useMutation({
    mutationFn: async (paymentId: number) => {
      const response = await apiRequest("POST", `/api/vendor-payments/${paymentId}/remittances/generate`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-payments", viewingPayment?.id, "remittances"] });
      toast({
        title: "Remittance generated",
        description: "Remittance advice has been generated.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate remittance.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = (payment?: VendorPayment) => {
    if (payment) {
      setEditingPayment(payment);
      form.reset({
        vendorId: payment.vendorId,
        paymentDate: new Date(payment.paymentDate),
        amountTotal: payment.amountTotal,
        method: payment.method as "bank_transfer" | "cash" | "cheque" | "other",
        paymentReference: payment.paymentReference || "",
      });
      setSelectedVendorIdForCreate("");
      setSelectedBillIds(new Set());
      setDeductions([]);
    } else {
      setEditingPayment(null);
      form.reset({
        vendorId: "",
        paymentDate: new Date(),
        amountTotal: 0,
        method: "bank_transfer",
        paymentReference: "",
      });
      setSelectedVendorIdForCreate("");
      setSelectedBillIds(new Set());
      setDeductions([]);
      setNewDeductionReason("");
      setNewDeductionAmount("");
    }
    setIsDialogOpen(true);
  };

  const handleVendorChangeForCreate = (vendorId: string) => {
    setSelectedVendorIdForCreate(vendorId);
    form.setValue("vendorId", vendorId);
    setSelectedBillIds(new Set());
    setDeductions([]);
  };

  const toggleBillSelection = (billId: number) => {
    const newSet = new Set(selectedBillIds);
    if (newSet.has(billId)) {
      newSet.delete(billId);
    } else {
      newSet.add(billId);
    }
    setSelectedBillIds(newSet);
  };

  const selectAllBills = () => {
    if (selectedBillIds.size === unpaidBillsForCreate.length) {
      setSelectedBillIds(new Set());
    } else {
      setSelectedBillIds(new Set(unpaidBillsForCreate.map(b => b.id)));
    }
  };

  const addDeduction = () => {
    const amount = parseFloat(newDeductionAmount);
    if (!newDeductionReason.trim() || isNaN(amount) || amount <= 0) {
      toast({
        title: "Invalid deduction",
        description: "Please enter a reason and a valid amount.",
        variant: "destructive",
      });
      return;
    }
    setDeductions([...deductions, {
      id: crypto.randomUUID(),
      reason: newDeductionReason.trim(),
      amount,
    }]);
    setNewDeductionReason("");
    setNewDeductionAmount("");
  };

  const removeDeduction = (id: string) => {
    setDeductions(deductions.filter(d => d.id !== id));
  };

  const handleSubmit = (data: PaymentFormData) => {
    if (editingPayment) {
      const payload: Partial<InsertVendorPayment> = {
        vendorId: data.vendorId,
        paymentDate: data.paymentDate,
        amountTotal: data.amountTotal,
        method: data.method,
        paymentReference: data.paymentReference || null,
        status: "draft",
      };
      updateMutation.mutate({ id: editingPayment.id, data: payload });
    } else {
      const payload: CreatePaymentPayload = {
        vendorId: data.vendorId,
        paymentDate: data.paymentDate,
        amountTotal: data.amountTotal,
        method: data.method,
        paymentReference: data.paymentReference || null,
        status: "draft",
      };
      
      if (selectedBillIds.size > 0) {
        payload.selectedBillIds = Array.from(selectedBillIds);
      }
      if (deductions.length > 0) {
        payload.deductions = deductions.map(d => ({ reason: d.reason, amount: d.amount }));
        const deductionNotes = deductions.map(d => `${d.reason}: -$${d.amount.toFixed(2)}`).join(", ");
        payload.paymentReference = payload.paymentReference 
          ? `${payload.paymentReference} | Deductions: ${deductionNotes}`
          : `Deductions: ${deductionNotes}`;
      }
      createMutation.mutate(payload);
    }
  };

  const handleRowClick = (payment: VendorPayment) => {
    setViewingPayment(payment);
  };

  const handleAllocationSubmit = (data: AllocationFormData) => {
    if (viewingPayment) {
      addAllocationMutation.mutate({ paymentId: viewingPayment.id, data });
    }
  };

  const getVendorName = (vendorId: string): string => {
    const vendor = vendors?.find(v => v.jobtreadId === vendorId);
    return vendor?.name || vendorId;
  };

  const unpaidBills = useMemo(() => {
    if (!vendorBills) return [];
    return vendorBills.filter(bill => bill.status !== "paid");
  }, [vendorBills]);

  const filteredPayments = useMemo(() => {
    if (!payments) return [];
    
    let filtered = payments;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(payment => 
        payment.id.toString().includes(query) ||
        getVendorName(payment.vendorId).toLowerCase().includes(query) ||
        (payment.paymentReference && payment.paymentReference.toLowerCase().includes(query))
      );
    }

    if (statusFilter && statusFilter !== "__all__") {
      filtered = filtered.filter(payment => payment.status === statusFilter);
    }

    return filtered.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [payments, searchQuery, statusFilter, vendors]);

  const totalPayments = payments?.length || 0;
  const draftCount = payments?.filter(p => p.status === "draft").length || 0;
  const postedCount = payments?.filter(p => p.status === "posted").length || 0;
  const totalAmount = payments?.reduce((sum, p) => sum + (p.amountTotal || 0), 0) || 0;

  const currentPaymentDetails = paymentDetails || viewingPayment;
  const allocations = currentPaymentDetails && 'allocations' in currentPaymentDetails 
    ? currentPaymentDetails.allocations || [] 
    : [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/financial">
            <Button variant="ghost" size="icon" data-testid="button-back-to-financial">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-page-title">Vendor Payments</h1>
            <p className="text-sm text-muted-foreground">Manage payments to vendors</p>
          </div>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-new-payment">
          <Plus className="h-4 w-4 mr-2" />
          New Payment
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="card-lift stat-card stat-card-accent">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Payments</CardTitle>
            <div className="icon-gradient-accent rounded-md p-2">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-total-payments">
              {isLoading ? <Skeleton className="h-9 w-16" /> : totalPayments}
            </div>
            <p className="text-xs text-muted-foreground mt-1">All payments</p>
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
            <p className="text-xs text-muted-foreground mt-1">Not yet posted</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Posted</CardTitle>
            <div className="icon-gradient-success rounded-md p-2">
              <Check className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-posted-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : postedCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Completed payments</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-warning">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Amount</CardTitle>
            <div className="icon-gradient-warning rounded-md p-2">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold kpi-value" data-testid="text-total-amount">
              {isLoading ? <Skeleton className="h-9 w-24" /> : formatCurrency(totalAmount)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">All time</p>
          </CardContent>
        </Card>
      </div>

      <Card className="card-lift">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle className="text-sm font-medium">All Vendor Payments</CardTitle>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search payment, vendor..." 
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
                  <SelectItem value="posted">Posted</SelectItem>
                  <SelectItem value="void">Void</SelectItem>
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
          ) : filteredPayments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center" data-testid="empty-state">
              <div className="rounded-full bg-muted p-4 mb-4">
                <DollarSign className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-medium mb-1">No payments found</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery || statusFilter !== "__all__" 
                  ? "Try adjusting your search or filter"
                  : "Create your first vendor payment to get started"}
              </p>
              {!searchQuery && statusFilter === "__all__" && (
                <Button onClick={() => handleOpenDialog()} data-testid="button-create-first-payment">
                  <Plus className="h-4 w-4 mr-2" />
                  New Payment
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment ID</TableHead>
                    <TableHead>Vendor Name</TableHead>
                    <TableHead>Payment Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayments.map((payment) => (
                    <TableRow 
                      key={payment.id} 
                      className="cursor-pointer hover-elevate"
                      onClick={() => handleRowClick(payment)}
                      data-testid={`row-payment-${payment.id}`}
                    >
                      <TableCell className="font-medium" data-testid={`text-payment-id-${payment.id}`}>
                        #{payment.id}
                      </TableCell>
                      <TableCell data-testid={`text-vendor-name-${payment.id}`}>
                        {getVendorName(payment.vendorId)}
                      </TableCell>
                      <TableCell data-testid={`text-payment-date-${payment.id}`}>
                        {formatDate(payment.paymentDate)}
                      </TableCell>
                      <TableCell className="text-right font-medium" data-testid={`text-amount-${payment.id}`}>
                        {formatCurrency(payment.amountTotal)}
                      </TableCell>
                      <TableCell data-testid={`text-method-${payment.id}`}>
                        {getMethodLabel(payment.method)}
                      </TableCell>
                      <TableCell>
                        <Badge className={cn("gap-1", getStatusBadgeClass(payment.status))} data-testid={`badge-status-${payment.id}`}>
                          {getStatusIcon(payment.status)}
                          {getStatusLabel(payment.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRowClick(payment);
                            }}
                            data-testid={`button-view-${payment.id}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {payment.status === "draft" && (
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDialog(payment);
                              }}
                              data-testid={`button-edit-${payment.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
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
        <DialogContent className={cn("max-h-[90vh] overflow-y-auto", !editingPayment && selectedVendorIdForCreate ? "max-w-2xl" : "max-w-md")}>
          <DialogHeader>
            <DialogTitle data-testid="dialog-title">
              {editingPayment ? "Edit Payment" : "New Vendor Payment"}
            </DialogTitle>
            <DialogDescription>
              {editingPayment 
                ? "Update payment details" 
                : "Select invoices to pay and apply any deductions"}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="vendorId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendor</FormLabel>
                    <Select 
                      onValueChange={editingPayment ? field.onChange : handleVendorChangeForCreate} 
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-vendor">
                          <SelectValue placeholder="Select vendor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {vendors?.map((vendor) => (
                          <SelectItem key={vendor.jobtreadId} value={vendor.jobtreadId}>
                            {vendor.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {!editingPayment && selectedVendorIdForCreate && (
                <div className="space-y-4">
                  <Separator />
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <FormLabel className="flex items-center gap-2">
                        <Receipt className="h-4 w-4" />
                        Select Invoices to Pay
                      </FormLabel>
                      {unpaidBillsForCreate.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={selectAllBills}
                          data-testid="button-select-all-bills"
                        >
                          {selectedBillIds.size === unpaidBillsForCreate.length ? "Deselect All" : "Select All"}
                        </Button>
                      )}
                    </div>
                    
                    {loadingBillsForCreate ? (
                      <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                      </div>
                    ) : unpaidBillsForCreate.length === 0 ? (
                      <div className="text-center py-4 text-sm text-muted-foreground border rounded-md">
                        No unpaid invoices found for this vendor
                      </div>
                    ) : (
                      <div className="border rounded-md max-h-48 overflow-y-auto">
                        {unpaidBillsForCreate.map((bill) => (
                          <div 
                            key={bill.id}
                            className={cn(
                              "flex items-center gap-3 p-3 border-b last:border-b-0 hover-elevate cursor-pointer",
                              selectedBillIds.has(bill.id) && "bg-primary/5"
                            )}
                            onClick={() => toggleBillSelection(bill.id)}
                            data-testid={`row-bill-${bill.id}`}
                          >
                            <Checkbox 
                              checked={selectedBillIds.has(bill.id)}
                              onCheckedChange={() => toggleBillSelection(bill.id)}
                              data-testid={`checkbox-bill-${bill.id}`}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm">
                                  {bill.billNumber || `Bill #${bill.id}`}
                                </span>
                                {bill.jobName && (
                                  <Badge variant="secondary" className="text-xs truncate max-w-[150px]">
                                    {bill.jobName}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {bill.billDate && formatDate(bill.billDate)}
                              </div>
                            </div>
                            <div className="font-medium text-sm">
                              {formatCurrency(bill.total)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {selectedBillIds.size > 0 && (
                      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 rounded-md">
                        <span className="text-sm text-muted-foreground">
                          {selectedBillIds.size} invoice(s) selected
                        </span>
                        <span className="font-semibold">
                          {formatCurrency(selectedBillsTotal)}
                        </span>
                      </div>
                    )}
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <FormLabel className="flex items-center gap-2">
                      <Minus className="h-4 w-4" />
                      Deductions (Optional)
                    </FormLabel>
                    
                    {deductions.length > 0 && (
                      <div className="space-y-2 mb-2">
                        {deductions.map((deduction) => (
                          <div 
                            key={deduction.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 bg-destructive/5 border border-destructive/20 rounded-md"
                          >
                            <span className="text-sm flex-1 truncate">{deduction.reason}</span>
                            <span className="text-sm font-medium text-destructive">
                              -{formatCurrency(deduction.amount)}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => removeDeduction(deduction.id)}
                              data-testid={`button-remove-deduction-${deduction.id}`}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    <div className="flex gap-2">
                      <Input
                        placeholder="Reason (e.g., Defect credit)"
                        value={newDeductionReason}
                        onChange={(e) => setNewDeductionReason(e.target.value)}
                        className="flex-1"
                        data-testid="input-deduction-reason"
                      />
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Amount"
                        value={newDeductionAmount}
                        onChange={(e) => setNewDeductionAmount(e.target.value)}
                        className="w-28"
                        data-testid="input-deduction-amount"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={addDeduction}
                        data-testid="button-add-deduction"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    {totalDeductions > 0 && (
                      <div className="flex items-center justify-between px-3 py-2 bg-destructive/5 rounded-md">
                        <span className="text-sm text-muted-foreground">Total Deductions</span>
                        <span className="font-semibold text-destructive">
                          -{formatCurrency(totalDeductions)}
                        </span>
                      </div>
                    )}
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between px-4 py-3 bg-primary/10 rounded-md">
                    <span className="font-medium">Final Payment Amount</span>
                    <span className="text-xl font-bold text-primary" data-testid="text-final-amount">
                      {formatCurrency(finalPaymentAmount)}
                    </span>
                  </div>
                </div>
              )}

              <FormField
                control={form.control}
                name="paymentDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Payment Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="button-payment-date"
                          >
                            {field.value ? (
                              format(field.value, "PPP")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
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
                name="amountTotal"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.01"
                        placeholder="0.00"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        data-testid="input-amount"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Method</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-method">
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="cheque">Cheque</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="paymentReference"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Reference</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Bank reference, cheque number, etc."
                        {...field}
                        data-testid="input-reference"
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
                  {editingPayment ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewingPayment} onOpenChange={(open) => !open && setViewingPayment(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle data-testid="dialog-view-title">
              Payment #{viewingPayment?.id}
            </DialogTitle>
            <DialogDescription>
              Payment details, allocations, and remittance history
            </DialogDescription>
          </DialogHeader>
          
          {viewingPayment && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Vendor</p>
                  <p className="font-medium" data-testid="text-detail-vendor">{getVendorName(viewingPayment.vendorId)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Payment Date</p>
                  <p className="font-medium" data-testid="text-detail-date">{formatDate(viewingPayment.paymentDate)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Amount</p>
                  <p className="font-medium text-lg" data-testid="text-detail-amount">{formatCurrency(viewingPayment.amountTotal)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Method</p>
                  <p className="font-medium" data-testid="text-detail-method">{getMethodLabel(viewingPayment.method)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Reference</p>
                  <p className="font-medium" data-testid="text-detail-reference">{viewingPayment.paymentReference || "-"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge className={cn("gap-1 mt-1", getStatusBadgeClass(viewingPayment.status))} data-testid="badge-detail-status">
                    {getStatusIcon(viewingPayment.status)}
                    {getStatusLabel(viewingPayment.status)}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {viewingPayment.status === "draft" && (
                  <>
                    <Button 
                      onClick={() => postMutation.mutate(viewingPayment.id)}
                      disabled={postMutation.isPending}
                      data-testid="button-post-payment"
                    >
                      <Send className="h-4 w-4 mr-2" />
                      Post Payment
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => handleOpenDialog(viewingPayment)}
                      data-testid="button-edit-payment-detail"
                    >
                      <Pencil className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                  </>
                )}
                {viewingPayment.status === "posted" && (
                  <>
                    <Button 
                      onClick={() => generateRemittanceMutation.mutate(viewingPayment.id)}
                      disabled={generateRemittanceMutation.isPending}
                      data-testid="button-generate-remittance"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Generate Remittance
                    </Button>
                    <Button 
                      variant="destructive"
                      onClick={() => setVoidingPayment(viewingPayment)}
                      data-testid="button-void-payment"
                    >
                      <Ban className="h-4 w-4 mr-2" />
                      Void Payment
                    </Button>
                  </>
                )}
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-medium">Allocated Bills</h3>
                  {viewingPayment.status === "draft" && (
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => setAllocationDialogOpen(true)}
                      data-testid="button-add-allocation"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Allocation
                    </Button>
                  )}
                </div>
                {allocations.length === 0 ? (
                  <p className="text-sm text-muted-foreground" data-testid="text-no-allocations">
                    No bills allocated to this payment yet
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Bill ID</TableHead>
                        <TableHead className="text-right">Amount Applied</TableHead>
                        {viewingPayment.status === "draft" && <TableHead className="w-16"></TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allocations.map((allocation) => (
                        <TableRow key={allocation.id} data-testid={`row-allocation-${allocation.id}`}>
                          <TableCell>Bill #{allocation.vendorBillId}</TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(allocation.amountApplied)}
                          </TableCell>
                          {viewingPayment.status === "draft" && (
                            <TableCell>
                              <Button 
                                variant="ghost" 
                                size="icon"
                                onClick={() => setDeletingAllocationId(allocation.id)}
                                data-testid={`button-delete-allocation-${allocation.id}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>

              <div className="border-t pt-4">
                <h3 className="font-medium mb-3">Remittance History</h3>
                {!remittances || remittances.length === 0 ? (
                  <p className="text-sm text-muted-foreground" data-testid="text-no-remittances">
                    No remittances generated yet
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Sent At</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Recipient</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {remittances.map((remittance) => (
                        <TableRow key={remittance.id} data-testid={`row-remittance-${remittance.id}`}>
                          <TableCell>#{remittance.id}</TableCell>
                          <TableCell>{remittance.sentAt ? formatDate(remittance.sentAt) : "-"}</TableCell>
                          <TableCell>{remittance.sentVia || "-"}</TableCell>
                          <TableCell>{remittance.recipientEmail || "-"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={allocationDialogOpen} onOpenChange={setAllocationDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle data-testid="dialog-allocation-title">Add Bill Allocation</DialogTitle>
            <DialogDescription>
              Allocate payment to a vendor bill
            </DialogDescription>
          </DialogHeader>
          <Form {...allocationForm}>
            <form onSubmit={allocationForm.handleSubmit(handleAllocationSubmit)} className="space-y-4">
              <FormField
                control={allocationForm.control}
                name="vendorBillId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bill</FormLabel>
                    <Select onValueChange={(v) => field.onChange(parseInt(v))} value={field.value?.toString() || ""}>
                      <FormControl>
                        <SelectTrigger data-testid="select-bill">
                          <SelectValue placeholder="Select bill" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {unpaidBills.length === 0 ? (
                          <SelectItem value="0" disabled>No unpaid bills</SelectItem>
                        ) : (
                          unpaidBills.map((bill) => (
                            <SelectItem key={bill.id} value={bill.id.toString()}>
                              {bill.billNumber} - {formatCurrency(bill.total)}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={allocationForm.control}
                name="amountApplied"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount to Apply</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.01"
                        placeholder="0.00"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        data-testid="input-allocation-amount"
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
                  onClick={() => setAllocationDialogOpen(false)}
                  data-testid="button-allocation-cancel"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={addAllocationMutation.isPending}
                  data-testid="button-allocation-submit"
                >
                  Add Allocation
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingAllocationId} onOpenChange={(open) => !open && setDeletingAllocationId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle data-testid="dialog-delete-allocation-title">Remove Allocation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this bill allocation?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-delete-allocation-cancel">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingAllocationId && deleteAllocationMutation.mutate(deletingAllocationId)}
              data-testid="button-delete-allocation-confirm"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!voidingPayment} onOpenChange={(open) => !open && setVoidingPayment(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle data-testid="dialog-void-title">Void Payment</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to void this payment? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-void-cancel">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => voidingPayment && voidMutation.mutate(voidingPayment.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-void-confirm"
            >
              Void Payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
