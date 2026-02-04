import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2, Send, FileText, Receipt, ShoppingCart, ClipboardList, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type XeroDocumentType = "quote" | "invoice" | "bill" | "purchase_order";

export interface XeroLineItem {
  description: string;
  quantity: number;
  unitAmount: number;
  accountCode?: string;
}

export interface SendToXeroModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDocumentType?: XeroDocumentType;
  contactName?: string;
  contactType?: "customer" | "vendor";
  reference?: string;
  title?: string;
  lineItems?: XeroLineItem[];
  onSuccess?: (result: any) => void;
}

interface XeroStatus {
  connected: boolean;
  tenantId?: string;
  tenantName?: string;
}

const documentTypeInfo = {
  quote: {
    label: "Quote",
    description: "Sales quote for a customer",
    icon: FileText,
    contactLabel: "Customer (Company Name)",
  },
  invoice: {
    label: "Invoice",
    description: "Sales invoice for a customer",
    icon: Receipt,
    contactLabel: "Customer (Company Name)",
  },
  bill: {
    label: "Bill",
    description: "Purchase bill from a vendor",
    icon: ClipboardList,
    contactLabel: "Vendor (Company Name)",
  },
  purchase_order: {
    label: "Purchase Order",
    description: "Order to a vendor",
    icon: ShoppingCart,
    contactLabel: "Vendor (Company Name)",
  },
};

export function SendToXeroModal({
  open,
  onOpenChange,
  defaultDocumentType = "quote",
  contactName = "",
  contactType = "customer",
  reference = "",
  title = "",
  lineItems = [],
  onSuccess,
}: SendToXeroModalProps) {
  const { toast } = useToast();
  const [documentType, setDocumentType] = useState<XeroDocumentType>(defaultDocumentType);
  const [contactNameValue, setContactNameValue] = useState(contactName);
  const [referenceValue, setReferenceValue] = useState(reference);
  const [titleValue, setTitleValue] = useState(title);
  const [documentNumber, setDocumentNumber] = useState("");
  const [dateValue, setDateValue] = useState(new Date().toISOString().split("T")[0]);
  const [dueDateValue, setDueDateValue] = useState("");
  const [notes, setNotes] = useState("");

  // Reset state when modal opens or props change
  useEffect(() => {
    if (open) {
      setDocumentType(defaultDocumentType);
      setContactNameValue(contactName);
      setReferenceValue(reference);
      setTitleValue(title);
      setDocumentNumber("");
      setDateValue(new Date().toISOString().split("T")[0]);
      setDueDateValue("");
      setNotes("");
    }
  }, [open, defaultDocumentType, contactName, reference, title]);

  const { data: xeroStatus } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  const isCustomerDocument = documentType === "quote" || documentType === "invoice";
  const info = documentTypeInfo[documentType];

  const sendToXeroMutation = useMutation({
    mutationFn: async () => {
      const formattedLineItems = lineItems.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitAmount: item.unitAmount,
        accountCode: item.accountCode,
      }));

      let endpoint = "";
      let payload: Record<string, any> = {};

      switch (documentType) {
        case "quote":
          endpoint = "/api/xero/quote";
          payload = {
            customerName: contactNameValue,
            quoteNumber: documentNumber || undefined,
            quoteDate: dateValue,
            expiryDate: dueDateValue || undefined,
            reference: referenceValue || undefined,
            title: titleValue || undefined,
            summary: notes || undefined,
            lineItems: formattedLineItems,
          };
          break;
        case "invoice":
          endpoint = "/api/xero/invoice";
          payload = {
            customerName: contactNameValue,
            invoiceNumber: documentNumber || undefined,
            invoiceDate: dateValue,
            dueDate: dueDateValue || undefined,
            reference: referenceValue || undefined,
            lineItems: formattedLineItems,
          };
          break;
        case "bill":
          endpoint = "/api/xero/bill";
          payload = {
            vendorName: contactNameValue,
            invoiceNumber: documentNumber || undefined,
            invoiceDate: dateValue,
            dueDate: dueDateValue || undefined,
            lineItems: formattedLineItems,
          };
          break;
        case "purchase_order":
          endpoint = "/api/xero/purchase-order";
          payload = {
            vendorName: contactNameValue,
            purchaseOrderNumber: documentNumber || undefined,
            orderDate: dateValue,
            deliveryDate: dueDateValue || undefined,
            reference: referenceValue || undefined,
            lineItems: formattedLineItems,
          };
          break;
      }

      const response = await apiRequest("POST", endpoint, payload);
      return response.json();
    },
    onSuccess: (result) => {
      toast({
        title: "Sent to Xero",
        description: `${info.label} has been created as a draft in Xero. You can finalize and send it from there.`,
      });
      onOpenChange(false);
      onSuccess?.(result);
    },
    onError: (error: any) => {
      const errorMessage = error.message || "";
      
      // Check if this is a reconnection error - if so, refresh the status
      if (errorMessage.includes("disconnect and reconnect") || 
          errorMessage.includes("connection is invalid") ||
          errorMessage.includes("Please reconnect")) {
        // Invalidate the status query so the UI updates
        queryClient.invalidateQueries({ queryKey: ["/api/xero/status"] });
        toast({
          title: "Xero connection expired",
          description: "Please go to Settings > Xero to reconnect your account.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Failed to send to Xero",
          description: errorMessage || "Please check your Xero connection and try again.",
          variant: "destructive",
        });
      }
    },
  });

  const handleSend = () => {
    if (!contactNameValue.trim()) {
      toast({
        title: "Missing contact",
        description: `Please enter a ${isCustomerDocument ? "customer" : "vendor"} name.`,
        variant: "destructive",
      });
      return;
    }

    if (lineItems.length === 0) {
      toast({
        title: "No line items",
        description: "Cannot send a document with no line items.",
        variant: "destructive",
      });
      return;
    }

    sendToXeroMutation.mutate();
  };

  const total = lineItems.reduce((sum, item) => sum + item.quantity * item.unitAmount, 0);

  if (!xeroStatus?.connected) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Send to Xero
            </DialogTitle>
          </DialogHeader>
          <div className="py-6 text-center">
            <div className="text-muted-foreground mb-4">
              Xero is not connected. Please connect to Xero in Settings to send documents.
            </div>
            <Button variant="outline" asChild>
              <a href="/settings">Go to Settings</a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Send to Xero
          </DialogTitle>
          <DialogDescription>
            Create a draft document in Xero. You can then finalize the branding and send it from Xero.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Document Type</Label>
            <Select
              value={documentType}
              onValueChange={(value) => setDocumentType(value as XeroDocumentType)}
            >
              <SelectTrigger data-testid="select-xero-document-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(documentTypeInfo) as XeroDocumentType[]).map((type) => {
                  const typeInfo = documentTypeInfo[type];
                  const Icon = typeInfo.icon;
                  return (
                    <SelectItem key={type} value={type}>
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4" />
                        <span>{typeInfo.label}</span>
                        <span className="text-muted-foreground text-xs">- {typeInfo.description}</span>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{info.contactLabel}</Label>
              <Input
                value={contactNameValue}
                onChange={(e) => setContactNameValue(e.target.value)}
                placeholder={`Enter ${isCustomerDocument ? "customer" : "vendor"} name`}
                data-testid="input-xero-contact-name"
              />
            </div>
            <div className="space-y-2">
              <Label>{documentType === "quote" ? "Quote Number" : documentType === "invoice" ? "Invoice Number" : documentType === "bill" ? "Bill Number" : "PO Number"}</Label>
              <Input
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="Auto-generated if empty"
                data-testid="input-xero-document-number"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
                data-testid="input-xero-date"
              />
            </div>
            <div className="space-y-2">
              <Label>{documentType === "quote" ? "Expiry Date" : documentType === "purchase_order" ? "Delivery Date" : "Due Date"}</Label>
              <Input
                type="date"
                value={dueDateValue}
                onChange={(e) => setDueDateValue(e.target.value)}
                data-testid="input-xero-due-date"
              />
            </div>
          </div>

          {(documentType === "quote" || documentType === "purchase_order") && (
            <div className="space-y-2">
              <Label>Reference</Label>
              <Input
                value={referenceValue}
                onChange={(e) => setReferenceValue(e.target.value)}
                placeholder="Optional reference"
                data-testid="input-xero-reference"
              />
            </div>
          )}

          {documentType === "quote" && (
            <>
              <div className="space-y-2">
                <Label>Title</Label>
                <Input
                  value={titleValue}
                  onChange={(e) => setTitleValue(e.target.value)}
                  placeholder="Quote title"
                  data-testid="input-xero-title"
                />
              </div>
              <div className="space-y-2">
                <Label>Summary / Notes</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional notes for the quote"
                  rows={2}
                  data-testid="input-xero-notes"
                />
              </div>
            </>
          )}

          <div className="border rounded-lg p-3 bg-muted/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Line Items</span>
              <Badge variant="outline">{lineItems.length} items</Badge>
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1">
              {lineItems.slice(0, 5).map((item, index) => (
                <div key={index} className="flex justify-between text-sm">
                  <span className="text-muted-foreground truncate flex-1 mr-2">
                    {item.quantity > 1 ? `${item.quantity}x ` : ""}{item.description}
                  </span>
                  <span className="font-mono">
                    ${(item.quantity * item.unitAmount).toFixed(2)}
                  </span>
                </div>
              ))}
              {lineItems.length > 5 && (
                <div className="text-xs text-muted-foreground">
                  + {lineItems.length - 5} more items
                </div>
              )}
            </div>
            <div className="flex justify-between mt-2 pt-2 border-t font-medium">
              <span>Total (excl. GST)</span>
              <span className="font-mono">${total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSend}
            disabled={sendToXeroMutation.isPending}
            className="gap-2"
            data-testid="button-send-to-xero"
          >
            {sendToXeroMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            Send to Xero
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
