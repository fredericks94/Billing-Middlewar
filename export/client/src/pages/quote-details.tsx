import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Send,
  Check,
  X,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Briefcase,
  FileText,
  Download,
  Loader2,
  ExternalLink
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { SendToXeroModal, XeroLineItem } from "@/components/send-to-xero-modal";
import type { Quote, QuoteLineItem, InsertQuoteLineItem } from "@shared/schema";

const lineItemFormSchema = z.object({
  description: z.string().min(1, "Description is required"),
  category: z.string().optional(),
  quantity: z.coerce.number().min(0, "Quantity must be positive"),
  unit: z.string().optional(),
  unitPrice: z.coerce.number().min(0, "Unit price must be positive"),
});

type LineItemFormData = z.infer<typeof lineItemFormSchema>;

const editQuoteFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  customerName: z.string().min(1, "Customer name is required"),
  customerEmail: z.string().email().optional().or(z.literal("")),
  customerPhone: z.string().optional(),
  customerAddress: z.string().optional(),
});

type EditQuoteFormData = z.infer<typeof editQuoteFormSchema>;

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "accepted":
      return "default";
    case "sent":
      return "secondary";
    case "rejected":
    case "expired":
      return "destructive";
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
    case "accepted":
      return "Accepted";
    case "rejected":
      return "Rejected";
    case "expired":
      return "Expired";
    default:
      return status;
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

const CATEGORIES = [
  { value: "labor", label: "Labor" },
  { value: "materials", label: "Materials" },
  { value: "equipment", label: "Equipment" },
  { value: "other", label: "Other" },
];

const UNITS = [
  { value: "sqm", label: "sqm" },
  { value: "lm", label: "lm" },
  { value: "hours", label: "hours" },
  { value: "each", label: "each" },
  { value: "m", label: "m" },
  { value: "m2", label: "m²" },
  { value: "m3", label: "m³" },
  { value: "kg", label: "kg" },
  { value: "lot", label: "lot" },
];

export default function QuoteDetailsPage() {
  const { toast } = useToast();
  const params = useParams<{ quoteId?: string; id?: string }>();
  // Support both /documents/quotes/:quoteId and /quotes/:id routes
  const quoteId = params.quoteId ? parseInt(params.quoteId) : (params.id ? parseInt(params.id) : null);

  const [isLineItemDialogOpen, setIsLineItemDialogOpen] = useState(false);
  const [editingLineItem, setEditingLineItem] = useState<QuoteLineItem | null>(null);
  const [deletingLineItem, setDeletingLineItem] = useState<QuoteLineItem | null>(null);
  const [isEditQuoteDialogOpen, setIsEditQuoteDialogOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isXeroModalOpen, setIsXeroModalOpen] = useState(false);

  const { data: quote, isLoading: quoteLoading } = useQuery<Quote>({
    queryKey: ["/api/quotes", quoteId],
    enabled: quoteId !== null && !isNaN(quoteId),
  });

  const { data: lineItems, isLoading: lineItemsLoading } = useQuery<QuoteLineItem[]>({
    queryKey: ["/api/quotes", quoteId, "items"],
    enabled: quoteId !== null && !isNaN(quoteId),
  });

  const form = useForm<LineItemFormData>({
    resolver: zodResolver(lineItemFormSchema),
    defaultValues: {
      description: "",
      category: "",
      quantity: 1,
      unit: "each",
      unitPrice: 0,
    },
  });

  const editQuoteForm = useForm<EditQuoteFormData>({
    resolver: zodResolver(editQuoteFormSchema),
    defaultValues: {
      title: "",
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      customerAddress: "",
    },
  });

  const watchedQuantity = form.watch("quantity");
  const watchedUnitPrice = form.watch("unitPrice");
  const calculatedAmount = useMemo(() => {
    return (watchedQuantity || 0) * (watchedUnitPrice || 0);
  }, [watchedQuantity, watchedUnitPrice]);

  const quoteTotals = useMemo(() => {
    if (!lineItems || lineItems.length === 0) {
      return { subtotal: 0, gst: 0, total: 0 };
    }
    const subtotal = lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const gst = subtotal * 0.1;
    const total = subtotal + gst;
    return { subtotal, gst, total };
  }, [lineItems]);

  const sendMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/quotes/${quoteId}/send`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({ title: "Quote sent", description: "Quote has been marked as sent." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to send quote.", variant: "destructive" });
    },
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/quotes/${quoteId}/accept`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({ title: "Quote accepted", description: "Quote has been marked as accepted." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to accept quote.", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/quotes/${quoteId}/reject`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({ title: "Quote rejected", description: "Quote has been marked as rejected." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to reject quote.", variant: "destructive" });
    },
  });

  const addLineItemMutation = useMutation({
    mutationFn: async (data: Partial<InsertQuoteLineItem>) => {
      const response = await apiRequest("POST", `/api/quotes/${quoteId}/items`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      setIsLineItemDialogOpen(false);
      form.reset();
      toast({ title: "Line item added", description: "Line item has been added to the quote." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to add line item.", variant: "destructive" });
    },
  });

  const updateLineItemMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertQuoteLineItem> }) => {
      const response = await apiRequest("PATCH", `/api/quotes/${quoteId}/items/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      setIsLineItemDialogOpen(false);
      setEditingLineItem(null);
      form.reset();
      toast({ title: "Line item updated", description: "Line item has been updated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update line item.", variant: "destructive" });
    },
  });

  const deleteLineItemMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/quotes/${quoteId}/items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      setDeletingLineItem(null);
      toast({ title: "Line item deleted", description: "Line item has been removed." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to delete line item.", variant: "destructive" });
    },
  });

  const updateQuoteMutation = useMutation({
    mutationFn: async (data: EditQuoteFormData) => {
      const response = await apiRequest("PATCH", `/api/quotes/${quoteId}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      setIsEditQuoteDialogOpen(false);
      toast({ title: "Quote updated", description: "Quote details have been saved." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update quote.", variant: "destructive" });
    },
  });

  const handleOpenEditQuoteDialog = () => {
    if (quote) {
      editQuoteForm.reset({
        title: quote.title || "",
        customerName: quote.customerName || "",
        customerEmail: quote.customerEmail || "",
        customerPhone: quote.customerPhone || "",
        customerAddress: quote.customerAddress || "",
      });
    }
    setIsEditQuoteDialogOpen(true);
  };

  const handleDownloadPdf = async () => {
    if (!quoteId) return;
    setIsDownloading(true);
    try {
      const response = await fetch(`/api/quotes/${quoteId}/pdf`);
      if (!response.ok) throw new Error("Failed to generate PDF");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Quote-${quote?.quoteNumber || quoteId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({ title: "PDF Downloaded", description: "Quote PDF has been downloaded." });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to download PDF.", variant: "destructive" });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleOpenLineItemDialog = (item?: QuoteLineItem) => {
    if (item) {
      setEditingLineItem(item);
      form.reset({
        description: item.description,
        category: item.category || "",
        quantity: item.quantity,
        unit: item.unit || "each",
        unitPrice: item.unitPrice,
      });
    } else {
      setEditingLineItem(null);
      form.reset({
        description: "",
        category: "",
        quantity: 1,
        unit: "each",
        unitPrice: 0,
      });
    }
    setIsLineItemDialogOpen(true);
  };

  const handleSubmitLineItem = (data: LineItemFormData) => {
    const payload: Partial<InsertQuoteLineItem> = {
      quoteId: quoteId!,
      description: data.description,
      category: data.category || null,
      quantity: data.quantity,
      unit: data.unit || null,
      unitPrice: data.unitPrice,
      amount: data.quantity * data.unitPrice,
    };

    if (editingLineItem) {
      updateLineItemMutation.mutate({ id: editingLineItem.id, data: payload });
    } else {
      addLineItemMutation.mutate(payload);
    }
  };

  const isLoading = quoteLoading || lineItemsLoading;

  if (isLoading) {
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-9 w-9" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <FileText className="h-8 w-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2" data-testid="text-not-found">
            Quote Not Found
          </h2>
          <p className="text-muted-foreground mb-6">
            The quote you're looking for doesn't exist or has been deleted.
          </p>
          <Link href="/quotes">
            <Button data-testid="button-back-to-quotes">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Quotes
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const canSend = quote.status === "draft";
  const canAccept = quote.status === "sent";
  const canReject = quote.status === "sent";
  const canEdit = quote.status === "draft" || quote.status === "sent";

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/quotes">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl font-semibold" data-testid="text-quote-number">
                {quote.quoteNumber}
              </h1>
              <Badge variant={getStatusBadgeVariant(quote.status)} data-testid="badge-status">
                {getStatusLabel(quote.status)}
              </Badge>
            </div>
            <p className="text-muted-foreground" data-testid="text-quote-title">{quote.title}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadPdf}
            disabled={isDownloading}
            data-testid="button-download-quote"
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Download PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsXeroModalOpen(true)}
            disabled={!lineItems || lineItems.length === 0}
            data-testid="button-send-to-xero"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Send to Xero
          </Button>
          {canEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenEditQuoteDialog}
              data-testid="button-edit-quote"
            >
              <Pencil className="h-4 w-4 mr-2" />
              Edit
            </Button>
          )}
          {canSend && (
            <Button
              size="sm"
              onClick={() => sendMutation.mutate()}
              disabled={sendMutation.isPending}
              data-testid="button-send-quote"
            >
              <Send className="h-4 w-4 mr-2" />
              Send
            </Button>
          )}
          {canAccept && (
            <Button
              size="sm"
              variant="default"
              onClick={() => acceptMutation.mutate()}
              disabled={acceptMutation.isPending}
              data-testid="button-accept-quote"
            >
              <Check className="h-4 w-4 mr-2" />
              Mark as Accepted
            </Button>
          )}
          {canReject && (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => rejectMutation.mutate()}
              disabled={rejectMutation.isPending}
              data-testid="button-reject-quote"
            >
              <X className="h-4 w-4 mr-2" />
              Mark as Rejected
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
                Customer Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <User className="h-4 w-4 text-muted-foreground" />
                <span data-testid="text-customer-name">{quote.customerName}</span>
              </div>
              {quote.customerEmail && (
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span data-testid="text-customer-email">{quote.customerEmail}</span>
                </div>
              )}
              {quote.customerPhone && (
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span data-testid="text-customer-phone">{quote.customerPhone}</span>
                </div>
              )}
              {quote.customerAddress && (
                <div className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span data-testid="text-customer-address">{quote.customerAddress}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
                Quote Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Issue Date:</span>
                <span data-testid="text-issue-date">{formatDate(quote.issueDate)}</span>
              </div>
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Expiry Date:</span>
                <span data-testid="text-expiry-date">{formatDate(quote.expiryDate)}</span>
              </div>
              {quote.jobId && (
                <div className="flex items-center gap-3">
                  <Briefcase className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Linked Job:</span>
                  <Link href={`/jobs/${quote.jobId}`}>
                    <span className="text-primary hover:underline" data-testid="link-job">
                      {quote.jobName || quote.jobId}
                    </span>
                  </Link>
                </div>
              )}
              {quote.description && (
                <div className="pt-3 border-t">
                  <p className="text-sm text-muted-foreground mb-1">Internal Notes:</p>
                  <p data-testid="text-description">{quote.description}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
                Line Items
              </CardTitle>
              {canEdit && (
                <Button size="sm" onClick={() => handleOpenLineItemDialog()} data-testid="button-add-line-item">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Line Item
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {!lineItems || lineItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground" data-testid="text-no-line-items">
                  No line items yet. Add items to build your quote.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Description</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className="text-right">Unit Price</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        {canEdit && <TableHead className="w-20">Actions</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lineItems.map((item) => (
                        <TableRow key={item.id} data-testid={`row-line-item-${item.id}`}>
                          <TableCell data-testid={`text-description-${item.id}`}>{item.description}</TableCell>
                          <TableCell data-testid={`text-category-${item.id}`}>
                            {item.category ? (
                              <Badge variant="outline">
                                {CATEGORIES.find(c => c.value === item.category)?.label || item.category}
                              </Badge>
                            ) : "-"}
                          </TableCell>
                          <TableCell className="text-right" data-testid={`text-quantity-${item.id}`}>
                            {item.quantity}
                          </TableCell>
                          <TableCell data-testid={`text-unit-${item.id}`}>{item.unit || "-"}</TableCell>
                          <TableCell className="text-right" data-testid={`text-unit-price-${item.id}`}>
                            {formatCurrency(item.unitPrice)}
                          </TableCell>
                          <TableCell className="text-right font-medium" data-testid={`text-amount-${item.id}`}>
                            {formatCurrency(item.amount)}
                          </TableCell>
                          {canEdit && (
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleOpenLineItemDialog(item)}
                                  data-testid={`button-edit-item-${item.id}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeletingLineItem(item)}
                                  data-testid={`button-delete-item-${item.id}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
                Quote Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Subtotal</span>
                <span data-testid="text-subtotal">{formatCurrency(quoteTotals.subtotal)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">GST (10%)</span>
                <span data-testid="text-gst">{formatCurrency(quoteTotals.gst)}</span>
              </div>
              <div className="border-t pt-3 flex justify-between items-center">
                <span className="font-semibold">Total</span>
                <span className="text-xl font-bold" data-testid="text-total">
                  {formatCurrency(quoteTotals.total)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={isLineItemDialogOpen} onOpenChange={setIsLineItemDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingLineItem ? "Edit Line Item" : "Add Line Item"}</DialogTitle>
            <DialogDescription>
              {editingLineItem ? "Modify line item details" : "Add a new line item to this quote"}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmitLineItem)} className="space-y-4">
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter item description"
                        {...field}
                        data-testid="input-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger data-testid="select-category">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CATEGORIES.map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          {...field}
                          data-testid="input-quantity"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="select-unit">
                            <SelectValue placeholder="Select unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {UNITS.map((unit) => (
                            <SelectItem key={unit.value} value={unit.value}>
                              {unit.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="unitPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit Price ($)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        {...field}
                        data-testid="input-unit-price"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="p-3 bg-muted rounded-md">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-semibold" data-testid="text-calculated-amount">
                    {formatCurrency(calculatedAmount)}
                  </span>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsLineItemDialogOpen(false)}
                  data-testid="button-cancel-line-item"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={addLineItemMutation.isPending || updateLineItemMutation.isPending}
                  data-testid="button-save-line-item"
                >
                  {editingLineItem ? "Update" : "Add"} Line Item
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingLineItem} onOpenChange={() => setDeletingLineItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Line Item</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this line item? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingLineItem && deleteLineItemMutation.mutate(deletingLineItem.id)}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isEditQuoteDialogOpen} onOpenChange={setIsEditQuoteDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Quote</DialogTitle>
            <DialogDescription>Update quote details and customer information</DialogDescription>
          </DialogHeader>
          <Form {...editQuoteForm}>
            <form onSubmit={editQuoteForm.handleSubmit((data) => updateQuoteMutation.mutate(data))} className="space-y-4">
              <FormField
                control={editQuoteForm.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quote Title</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-edit-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editQuoteForm.control}
                name="customerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Name</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-edit-customer-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editQuoteForm.control}
                name="customerEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} data-testid="input-edit-customer-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editQuoteForm.control}
                name="customerPhone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Phone</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-edit-customer-phone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editQuoteForm.control}
                name="customerAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Address</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-edit-customer-address" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditQuoteDialogOpen(false)}
                  data-testid="button-cancel-edit-quote"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={updateQuoteMutation.isPending}
                  data-testid="button-save-edit-quote"
                >
                  {updateQuoteMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Send to Xero Modal */}
      <SendToXeroModal
        open={isXeroModalOpen}
        onOpenChange={setIsXeroModalOpen}
        defaultDocumentType="quote"
        contactName={quote?.customerName || ""}
        contactType="customer"
        reference={quote?.quoteNumber || ""}
        title={quote?.title || ""}
        lineItems={
          lineItems?.map((item): XeroLineItem => ({
            description: item.description,
            quantity: item.quantity,
            unitAmount: item.unitPrice,
          })) || []
        }
        onSuccess={() => {
          toast({
            title: "Quote sent to Xero",
            description: "The quote has been created as a draft in Xero. You can finalize and send it from there.",
          });
        }}
      />
    </div>
  );
}
