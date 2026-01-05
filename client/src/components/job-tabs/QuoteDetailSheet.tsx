import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Maximize2,
  Loader2,
  User,
  DollarSign,
  Calendar,
  Plus,
  Pencil,
  Trash2,
  Send,
  Check,
  X,
  ArrowRight,
  FileText,
} from "lucide-react";
import type { Quote, QuoteLineItem, InsertQuoteLineItem } from "@shared/schema";

interface QuoteDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteId: number | null;
  jobId: string;
}

const lineItemFormSchema = z.object({
  description: z.string().min(1, "Description is required"),
  category: z.string().optional(),
  quantity: z.coerce.number().min(0, "Quantity must be positive"),
  unit: z.string().optional(),
  unitPrice: z.coerce.number().min(0, "Unit price must be positive"),
});

type LineItemFormData = z.infer<typeof lineItemFormSchema>;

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

export function QuoteDetailSheet({ open, onOpenChange, quoteId, jobId }: QuoteDetailSheetProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [isLineItemDialogOpen, setIsLineItemDialogOpen] = useState(false);
  const [editingLineItem, setEditingLineItem] = useState<QuoteLineItem | null>(null);
  const [deletingLineItem, setDeletingLineItem] = useState<QuoteLineItem | null>(null);

  const { data: quote, isLoading: quoteLoading } = useQuery<Quote>({
    queryKey: ["/api/quotes", quoteId],
    enabled: !!quoteId && open,
  });

  const { data: lineItems, isLoading: lineItemsLoading } = useQuery<QuoteLineItem[]>({
    queryKey: ["/api/quotes", quoteId, "items"],
    enabled: !!quoteId && open,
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
    onError: (error: Error) => {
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
    onError: (error: Error) => {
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
    onError: (error: Error) => {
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
    onError: (error: Error) => {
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
    onError: (error: Error) => {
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
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to delete line item.", variant: "destructive" });
    },
  });

  const handleOpenFullView = () => {
    onOpenChange(false);
    setLocation(`/quotes/${quoteId}`);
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

  if (!quoteId) return null;

  const isLoading = quoteLoading || lineItemsLoading;
  const canSend = quote?.status === "draft";
  const canAccept = quote?.status === "sent";
  const canReject = quote?.status === "sent";
  const canEdit = quote?.status === "draft" || quote?.status === "sent";

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-[720px] lg:max-w-[800px] overflow-hidden flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b flex-shrink-0">
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-lg truncate" data-testid="sheet-quote-number">
                    {quote?.quoteNumber || "Quote Details"}
                  </SheetTitle>
                  {quote && (
                    <Badge variant={getStatusBadgeVariant(quote.status)} data-testid="badge-quote-status">
                      {getStatusLabel(quote.status)}
                    </Badge>
                  )}
                </div>
                <SheetDescription className="flex items-center gap-2 mt-1" data-testid="sheet-quote-title">
                  <FileText className="h-3 w-3" />
                  {quote?.title || "Loading..."}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {isLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : quote ? (
            <ScrollArea className="flex-1">
              <div className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Customer</p>
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium" data-testid="text-customer-name">
                        {quote.customerName}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Issue Date</p>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm" data-testid="text-issue-date">
                        {formatDate(quote.issueDate)}
                      </span>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-primary">
                      Line Items ({lineItems?.length || 0})
                    </h3>
                    {canEdit && (
                      <Button size="sm" onClick={() => handleOpenLineItemDialog()} data-testid="button-add-line-item">
                        <Plus className="h-4 w-4 mr-1" />
                        Add Item
                      </Button>
                    )}
                  </div>

                  {!lineItems || lineItems.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground text-sm" data-testid="text-no-line-items">
                      No line items yet. Add items to build your quote.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border rounded-md">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Description</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead className="text-right">Qty</TableHead>
                            <TableHead>Unit</TableHead>
                            <TableHead className="text-right">Price</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                            {canEdit && <TableHead className="w-16"></TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {lineItems.map((item) => (
                            <TableRow key={item.id} data-testid={`row-line-item-${item.id}`}>
                              <TableCell className="max-w-[150px] truncate" data-testid={`text-description-${item.id}`}>
                                {item.description}
                              </TableCell>
                              <TableCell data-testid={`text-category-${item.id}`}>
                                {item.category && (
                                  <Badge variant="outline" className="text-xs">
                                    {item.category}
                                  </Badge>
                                )}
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
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => handleOpenLineItemDialog(item)}
                                      data-testid={`button-edit-item-${item.id}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => setDeletingLineItem(item)}
                                      data-testid={`button-delete-item-${item.id}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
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
                </div>

                <Separator />

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span data-testid="text-subtotal">{formatCurrency(quoteTotals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">GST (10%)</span>
                    <span data-testid="text-gst">{formatCurrency(quoteTotals.gst)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-base pt-2 border-t">
                    <span>Total</span>
                    <span className="flex items-center gap-1" data-testid="text-total">
                      <DollarSign className="h-4 w-4" />
                      {formatCurrency(quoteTotals.total)}
                    </span>
                  </div>
                </div>

                <Separator />

                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {canSend && (
                      <Button
                        size="sm"
                        onClick={() => sendMutation.mutate()}
                        disabled={sendMutation.isPending}
                        data-testid="button-send-quote"
                      >
                        {sendMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        Send Quote
                      </Button>
                    )}
                    {canAccept && (
                      <Button
                        size="sm"
                        onClick={() => acceptMutation.mutate()}
                        disabled={acceptMutation.isPending}
                        data-testid="button-accept-quote"
                      >
                        {acceptMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4 mr-2" />
                        )}
                        Accept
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
                        {rejectMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <X className="h-4 w-4 mr-2" />
                        )}
                        Reject
                      </Button>
                    )}
                  </div>

                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={handleOpenFullView}
                    data-testid="button-full-view-quote"
                  >
                    <Maximize2 className="h-4 w-4 mr-2" />
                    Open Full View
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </div>
            </ScrollArea>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground" data-testid="text-quote-not-found">Quote not found</p>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={isLineItemDialogOpen} onOpenChange={setIsLineItemDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle data-testid="dialog-title-line-item">
              {editingLineItem ? "Edit Line Item" : "Add Line Item"}
            </DialogTitle>
            <DialogDescription>
              {editingLineItem ? "Update the line item details below." : "Enter the details for the new line item."}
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
                      <Input {...field} placeholder="Enter description" data-testid="input-description" />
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
                          {...field}
                          type="number"
                          step="0.01"
                          placeholder="1"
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
                        {...field}
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        data-testid="input-unit-price"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="pt-2 border-t">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Calculated Amount:</span>
                  <span className="font-medium" data-testid="text-calculated-amount">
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
                  {(addLineItemMutation.isPending || updateLineItemMutation.isPending) && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  {editingLineItem ? "Update" : "Add"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingLineItem} onOpenChange={() => setDeletingLineItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle data-testid="dialog-title-delete">Delete Line Item</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingLineItem?.description}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingLineItem && deleteLineItemMutation.mutate(deletingLineItem.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteLineItemMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
