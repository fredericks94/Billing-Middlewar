import { useState, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  FileText, 
  Receipt, 
  ShoppingCart,
  Loader2,
  Calendar
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { BudgetItem } from "@shared/schema";

export type DocumentType = "quote" | "change_order" | "invoice" | "deposit" | "purchase_order" | "work_order";

interface CreateDocumentFromBudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType: DocumentType;
  jobId: string;
  jobName: string;
  customerName: string;
  customerEmail: string;
  customerAddress: string;
  selectedItems: BudgetItem[];
  budgetMarginPercent: number;
  onSuccess?: () => void;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function calculateUnitPrice(unitCost: number, marginPercent: number): number {
  const cappedMargin = Math.min(marginPercent, 99);
  if (cappedMargin <= 0) return unitCost;
  return unitCost / (1 - cappedMargin / 100);
}

const DOCUMENT_TYPE_CONFIG: Record<DocumentType, { 
  title: string; 
  icon: typeof FileText;
  apiEndpoint: string;
  numberPrefix: string;
  colorClass: string;
}> = {
  quote: { 
    title: "Quote", 
    icon: FileText, 
    apiEndpoint: "/api/quotes",
    numberPrefix: "QUO",
    colorClass: "text-blue-500"
  },
  change_order: { 
    title: "Change Order", 
    icon: FileText, 
    apiEndpoint: "/api/change-orders",
    numberPrefix: "CO",
    colorClass: "text-purple-500"
  },
  invoice: { 
    title: "Invoice", 
    icon: Receipt, 
    apiEndpoint: "/api/invoices",
    numberPrefix: "INV",
    colorClass: "text-orange-500"
  },
  deposit: { 
    title: "Deposit Invoice", 
    icon: Receipt, 
    apiEndpoint: "/api/invoices",
    numberPrefix: "DEP",
    colorClass: "text-green-500"
  },
  purchase_order: { 
    title: "Purchase Order", 
    icon: ShoppingCart, 
    apiEndpoint: "/api/purchase-orders",
    numberPrefix: "PO",
    colorClass: "text-amber-500"
  },
  work_order: { 
    title: "Work Order", 
    icon: ShoppingCart, 
    apiEndpoint: "/api/work-orders",
    numberPrefix: "WO",
    colorClass: "text-teal-500"
  },
};

export function CreateDocumentFromBudgetDialog({
  open,
  onOpenChange,
  documentType,
  jobId,
  jobName,
  customerName,
  customerEmail,
  customerAddress,
  selectedItems,
  budgetMarginPercent,
  onSuccess,
}: CreateDocumentFromBudgetDialogProps) {
  const { toast } = useToast();
  const config = DOCUMENT_TYPE_CONFIG[documentType];
  const Icon = config.icon;
  
  const [formData, setFormData] = useState({
    documentDate: new Date().toISOString().split("T")[0],
    dueDate: "",
    notes: "",
    vendorId: "",
  });

  const totals = useMemo(() => {
    let totalCost = 0;
    let totalPrice = 0;
    
    selectedItems.forEach(item => {
      const qty = item.quantity || 0;
      const unitCost = item.unitCost || 0;
      const effectiveMargin = item.marginPercent ?? budgetMarginPercent;
      const unitPrice = calculateUnitPrice(unitCost, effectiveMargin);
      
      totalCost += qty * unitCost;
      totalPrice += qty * unitPrice;
    });
    
    return { 
      totalCost, 
      totalPrice, 
      tax: totalPrice * 0.1, 
      grandTotal: totalPrice * 1.1 
    };
  }, [selectedItems, budgetMarginPercent]);

  const createDocumentMutation = useMutation({
    mutationFn: async () => {
      const documentNumber = `${config.numberPrefix}-${Date.now().toString().slice(-6)}`;
      
      const lineItems = selectedItems.map(item => {
        const qty = item.quantity || 1;
        const unitCost = item.unitCost || 0;
        const effectiveMargin = item.marginPercent ?? budgetMarginPercent;
        const unitPrice = calculateUnitPrice(unitCost, effectiveMargin);
        
        return {
          budgetItemId: item.id,
          description: item.description,
          category: item.category,
          quantity: qty,
          unit: item.unit || "each",
          unitCost,
          unitPrice,
          amount: qty * unitPrice,
        };
      });

      const isVendorDocument = documentType === "purchase_order" || documentType === "work_order";
      const isInvoiceType = documentType === "invoice" || documentType === "deposit";

      let payload: Record<string, unknown>;

      if (isInvoiceType) {
        payload = {
          jobId,
          number: documentNumber,
          status: "draft",
          date: formData.documentDate ? new Date(formData.documentDate) : new Date(),
          dueDate: formData.dueDate ? new Date(formData.dueDate) : null,
          notes: formData.notes || null,
          subtotal: totals.totalPrice,
          tax: totals.tax,
          total: totals.grandTotal,
          isDeposit: documentType === "deposit",
        };

        const response = await apiRequest("POST", `/api/jobs/${jobId}/invoices`, payload);
        const invoice = await response.json();

        for (const lineItem of lineItems) {
          await apiRequest("POST", `/api/invoices/${invoice.id}/items`, {
            budgetItemId: lineItem.budgetItemId,
            sourceType: "budget",
            sourceId: lineItem.budgetItemId,
            description: lineItem.description,
            qty: lineItem.quantity,
            unit: lineItem.unit,
            unitPrice: lineItem.unitPrice,
            amount: lineItem.amount,
          });
        }

        return invoice;
      } else if (documentType === "purchase_order") {
        // Purchase order requires vendor info - convert date string to Date object
        payload = {
          jobId,
          jobName,
          vendorName: "TBD - Select Vendor", // User needs to edit and select vendor
          subtotal: totals.totalCost,
          gst: totals.totalCost * 0.1,
          total: totals.totalCost * 1.1,
          status: "draft",
          issueDate: formData.documentDate ? new Date(formData.documentDate) : new Date(),
          deliveryNotes: formData.notes || null,
        };
        
        // Create PO
        const poResponse = await apiRequest("POST", "/api/purchase-orders", payload);
        const po = await poResponse.json();
        
        // Add line items (using quantity and unitPrice per schema)
        for (const lineItem of lineItems) {
          await apiRequest("POST", `/api/purchase-orders/${po.id}/items`, {
            description: lineItem.description,
            quantity: lineItem.quantity,
            unit: lineItem.unit,
            unitPrice: lineItem.unitCost, // Use cost as price for vendor docs
            amount: lineItem.quantity * lineItem.unitCost,
          });
        }
        
        return po;
      } else if (documentType === "work_order") {
        // Work order requires vendor and scope
        payload = {
          jobId,
          vendorId: "TBD", // User needs to select vendor
          number: documentNumber,
          scope: selectedItems.map(i => i.description).join(", "),
          status: "draft",
          notes: formData.notes || null,
        };
        
        const response = await apiRequest("POST", `/api/jobs/${jobId}/work-orders`, payload);
        return response.json();
      } else if (documentType === "quote") {
        // Quote requires specific schema fields - convert date strings to Date objects
        payload = {
          customerName: customerName || "Customer",
          customerEmail: customerEmail || null,
          customerAddress: customerAddress || null,
          jobId,
          jobName,
          jobAddress: customerAddress || null,
          title: `Quote for ${jobName}`,
          description: formData.notes || null,
          subtotal: totals.totalPrice,
          gst: totals.tax,
          total: totals.grandTotal,
          status: "draft",
          issueDate: formData.documentDate ? new Date(formData.documentDate) : null,
          expiryDate: formData.dueDate ? new Date(formData.dueDate) : null,
        };
        
        // Create quote first
        const quoteResponse = await apiRequest("POST", "/api/quotes", payload);
        const quote = await quoteResponse.json();
        
        // Add line items to the quote
        for (const lineItem of lineItems) {
          await apiRequest("POST", `/api/quotes/${quote.id}/line-items`, {
            description: lineItem.description,
            category: lineItem.category,
            quantity: lineItem.quantity,
            unit: lineItem.unit,
            unitPrice: lineItem.unitPrice,
            amount: lineItem.amount,
          });
        }
        
        return quote;
      } else if (documentType === "change_order") {
        // Change order - create under the job
        const coNumber = `CO-${Date.now().toString().slice(-6)}`;
        payload = {
          number: coNumber,
          title: `Change Order for ${jobName}`,
          description: formData.notes || null,
          costDelta: totals.totalCost,
          revenueDelta: totals.totalPrice,
        };
        
        const response = await apiRequest("POST", `/api/jobs/${jobId}/change-orders`, payload);
        const changeOrder = await response.json();
        
        // Add line items (using qty not quantity per schema)
        for (const lineItem of lineItems) {
          await apiRequest("POST", `/api/change-orders/${changeOrder.id}/items`, {
            description: lineItem.description,
            qty: lineItem.quantity,
            unit: lineItem.unit,
            unitPrice: lineItem.unitPrice,
          });
        }
        
        return changeOrder;
      } else {
        // Generic fallback - should not reach here
        throw new Error(`Document type ${documentType} not supported`);
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/work-orders"] });
      
      toast({
        title: `${config.title} Created`,
        description: `${config.title} ${result.number || ""} has been created with ${selectedItems.length} line items.`,
      });
      
      onSuccess?.();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || `Failed to create ${config.title.toLowerCase()}`,
        variant: "destructive",
      });
    },
  });

  const isVendorDocument = documentType === "purchase_order" || documentType === "work_order";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className={`flex items-center gap-2 ${config.colorClass}`}>
            <Icon className="h-5 w-5" />
            CREATE {config.title.toUpperCase()}
          </DialogTitle>
          <DialogDescription>
            Create a {config.title.toLowerCase()} from selected budget items for {jobName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="doc-date">
                <Calendar className="h-3 w-3 inline mr-1" />
                Document Date
              </Label>
              <Input
                id="doc-date"
                type="date"
                value={formData.documentDate}
                onChange={(e) => setFormData({ ...formData, documentDate: e.target.value })}
                data-testid="input-document-date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="due-date">
                {documentType === "quote" || documentType === "change_order" ? "Valid Until" : "Due Date"}
              </Label>
              <Input
                id="due-date"
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                data-testid="input-due-date"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder={`Add notes for this ${config.title.toLowerCase()}...`}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="resize-none"
              rows={2}
              data-testid="input-notes"
            />
          </div>

          <Separator />

          <div>
            <h3 className="text-sm font-semibold mb-2">Selected Items ({selectedItems.length})</h3>
            <ScrollArea className="h-[200px] border rounded-md">
              <div className="p-2 space-y-1">
                {selectedItems.map((item) => {
                  const qty = item.quantity || 0;
                  const unitCost = item.unitCost || 0;
                  const effectiveMargin = item.marginPercent ?? budgetMarginPercent;
                  const unitPrice = calculateUnitPrice(unitCost, effectiveMargin);
                  const lineTotal = isVendorDocument ? qty * unitCost : qty * unitPrice;
                  
                  return (
                    <div 
                      key={item.id} 
                      className="flex items-center justify-between py-2 px-3 rounded-md bg-muted/50 text-sm"
                      data-testid={`selected-item-${item.id}`}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Badge variant="secondary" className="capitalize shrink-0">
                          {item.category || "Other"}
                        </Badge>
                        <span className="truncate">{item.description}</span>
                      </div>
                      <div className="flex items-center gap-4 text-muted-foreground">
                        <span>{qty} {item.unit || "each"}</span>
                        <span className="font-medium text-foreground">{formatCurrency(lineTotal)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>

          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatCurrency(isVendorDocument ? totals.totalCost : totals.totalPrice)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">GST (10%)</span>
              <span>{formatCurrency(isVendorDocument ? totals.totalCost * 0.1 : totals.tax)}</span>
            </div>
            <Separator />
            <div className="flex justify-between font-bold text-lg">
              <span>Total</span>
              <span className={config.colorClass}>
                {formatCurrency(isVendorDocument ? totals.totalCost * 1.1 : totals.grandTotal)}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button 
            variant="outline" 
            onClick={() => onOpenChange(false)}
            data-testid="button-cancel-document"
          >
            Cancel
          </Button>
          <Button
            onClick={() => createDocumentMutation.mutate()}
            disabled={selectedItems.length === 0 || createDocumentMutation.isPending}
            data-testid="button-create-document"
          >
            {createDocumentMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creating...
              </>
            ) : (
              `Create ${config.title}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
