import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Receipt, ArrowLeft, AlertCircle } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface BudgetItemForInvoicing {
  id: number;
  budgetId: number;
  description: string;
  category: string | null;
  quantity: number | null;
  unit: string | null;
  unitCost: number | null;
  unitPrice: number | null;
  plannedCost: number;
  approvedPrice: number;
  invoicedAmount: number;
  invoicedPercent: number;
  remainingAmount: number;
  remainingPercent: number;
}

interface BudgetItemsResponse {
  budgetItems: BudgetItemForInvoicing[];
  budgetId: number | null;
  budgetStatus: string | null;
  hasApprovedBudget: boolean;
}

interface SelectedItem {
  budgetItemId: number;
  description: string;
  approvedPrice: number;
  thisDocumentAmount: number;
  thisDocumentPercent: number;
}

interface CreateInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobName: string;
  customerName: string;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

export function CreateInvoiceDialog({
  open,
  onOpenChange,
  jobId,
  jobName,
  customerName,
}: CreateInvoiceDialogProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState<"select" | "confirm">("select");
  const [sourceTab, setSourceTab] = useState<"items" | "bills">("items");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItems, setSelectedItems] = useState<Map<number, SelectedItem>>(new Map());

  const { data: budgetData, isLoading } = useQuery<BudgetItemsResponse>({
    queryKey: ["/api/jobs", jobId, "budget-items-for-invoicing"],
    queryFn: async () => {
      const response = await fetch(`/api/jobs/${jobId}/budget-items-for-invoicing`);
      if (!response.ok) throw new Error("Failed to fetch budget items");
      return response.json();
    },
    enabled: open,
  });

  useEffect(() => {
    if (!open) {
      setStep("select");
      setSearchQuery("");
      setSelectedItems(new Map());
    }
  }, [open]);

  const filteredItems = useMemo(() => {
    if (!budgetData?.budgetItems) return [];
    if (!searchQuery) return budgetData.budgetItems;
    const query = searchQuery.toLowerCase();
    return budgetData.budgetItems.filter(
      (item) =>
        item.description.toLowerCase().includes(query) ||
        item.category?.toLowerCase().includes(query)
    );
  }, [budgetData?.budgetItems, searchQuery]);

  const toggleItemSelection = (item: BudgetItemForInvoicing) => {
    const newSelected = new Map(selectedItems);
    if (newSelected.has(item.id)) {
      newSelected.delete(item.id);
    } else {
      newSelected.set(item.id, {
        budgetItemId: item.id,
        description: item.description,
        approvedPrice: item.approvedPrice,
        thisDocumentAmount: item.remainingAmount,
        thisDocumentPercent: item.remainingPercent,
      });
    }
    setSelectedItems(newSelected);
  };

  const selectAll = () => {
    const newSelected = new Map<number, SelectedItem>();
    filteredItems.forEach((item) => {
      if (item.remainingAmount > 0) {
        newSelected.set(item.id, {
          budgetItemId: item.id,
          description: item.description,
          approvedPrice: item.approvedPrice,
          thisDocumentAmount: item.remainingAmount,
          thisDocumentPercent: item.remainingPercent,
        });
      }
    });
    setSelectedItems(newSelected);
  };

  const deselectAll = () => {
    setSelectedItems(new Map());
  };

  const updateItemAmount = (budgetItemId: number, amount: number) => {
    const newSelected = new Map(selectedItems);
    const item = newSelected.get(budgetItemId);
    const budgetItem = budgetData?.budgetItems.find(b => b.id === budgetItemId);
    if (item && budgetItem) {
      const clampedAmount = Math.max(0, Math.min(amount, budgetItem.remainingAmount));
      const percent = item.approvedPrice > 0 ? (clampedAmount / item.approvedPrice) * 100 : 100;
      newSelected.set(budgetItemId, {
        ...item,
        thisDocumentAmount: clampedAmount,
        thisDocumentPercent: percent,
      });
      setSelectedItems(newSelected);
    }
  };

  const updateItemPercent = (budgetItemId: number, percent: number) => {
    const newSelected = new Map(selectedItems);
    const item = newSelected.get(budgetItemId);
    const budgetItem = budgetData?.budgetItems.find(b => b.id === budgetItemId);
    if (item && budgetItem) {
      const clampedPercent = Math.max(0, Math.min(percent, budgetItem.remainingPercent));
      const amount = (item.approvedPrice * clampedPercent) / 100;
      newSelected.set(budgetItemId, {
        ...item,
        thisDocumentAmount: amount,
        thisDocumentPercent: clampedPercent,
      });
      setSelectedItems(newSelected);
    }
  };

  const selectedTotal = useMemo(() => {
    let total = 0;
    selectedItems.forEach((item) => {
      total += item.thisDocumentAmount;
    });
    return total;
  }, [selectedItems]);

  const createInvoiceMutation = useMutation({
    mutationFn: async () => {
      const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
      
      const invoicePayload = {
        jobId,
        number: invoiceNumber,
        status: "draft",
        subtotal: selectedTotal,
        tax: selectedTotal * 0.1,
        total: selectedTotal * 1.1,
      };
      
      const invoiceResponse = await apiRequest("POST", `/api/jobs/${jobId}/invoices`, invoicePayload);
      const invoice = await invoiceResponse.json();
      
      const itemsArray = Array.from(selectedItems.values());
      for (const item of itemsArray) {
        const budgetItem = budgetData?.budgetItems.find((b) => b.id === item.budgetItemId);
        await apiRequest("POST", `/api/invoices/${invoice.id}/items`, {
          budgetItemId: item.budgetItemId,
          sourceType: "budget",
          sourceId: item.budgetItemId,
          description: item.description,
          qty: budgetItem?.quantity || 1,
          unit: budgetItem?.unit || "each",
          unitPrice: budgetItem?.unitPrice || item.thisDocumentAmount,
          amount: item.thisDocumentAmount,
          approvedAmount: item.approvedPrice,
          invoicedPercent: item.thisDocumentPercent,
        });
      }
      
      return invoice;
    },
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "budget-items-for-invoicing"] });
      toast({
        title: "Invoice Created",
        description: `Invoice ${invoice.number} has been created with ${selectedItems.size} line items.`,
      });
      onOpenChange(false);
      setLocation(`/invoices/${invoice.id}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create invoice",
        variant: "destructive",
      });
    },
  });

  const handleCreate = () => {
    createInvoiceMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-orange-500 flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            CREATE INVOICE
          </DialogTitle>
          <DialogDescription>
            Select budget items to include in this invoice for {jobName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-orange-500 mb-1">SELECT INVOICE SOURCE</h3>
            <p className="text-xs text-muted-foreground mb-2">
              Choose whether you'd like to base your invoice off of specific items, bills and time, or the entire job.
            </p>
            <Tabs value={sourceTab} onValueChange={(v) => setSourceTab(v as "items" | "bills")}>
              <TabsList>
                <TabsTrigger value="items" data-testid="tab-invoice-items">Items</TabsTrigger>
                <TabsTrigger value="bills" data-testid="tab-invoice-bills">Bills and Time</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-orange-500 mb-1">SELECT ITEMS</h3>
            <p className="text-xs text-muted-foreground mb-2">
              You'll be able to add and modify any of these items later.
            </p>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search cost items..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-invoice-search"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !budgetData?.budgetItems.length ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Budget Items</h3>
              <p className="text-sm text-muted-foreground">
                Create a budget for this job first to select items for invoicing.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-2">
                <Button variant="outline" size="sm" onClick={selectAll} data-testid="button-select-all">
                  Select All
                </Button>
                <Button variant="outline" size="sm" onClick={deselectAll} data-testid="button-deselect-all">
                  Deselect All
                </Button>
              </div>

              <ScrollArea className="flex-1 border rounded-md">
                <div className="min-w-[700px]">
                  <div className="grid grid-cols-[auto,1fr,1fr,1fr,0.5fr,1fr,0.5fr] gap-2 px-3 py-2 bg-muted/50 text-xs font-medium sticky top-0 border-b">
                    <div className="w-6"></div>
                    <div>Cost Group</div>
                    <div className="text-right">Approved Price</div>
                    <div className="text-right">Invoiced Price</div>
                    <div className="text-right">%</div>
                    <div className="text-right">This Document</div>
                    <div className="text-right">%</div>
                  </div>
                  {filteredItems.map((item) => {
                    const isSelected = selectedItems.has(item.id);
                    const selectedItem = selectedItems.get(item.id);
                    const fullyInvoiced = item.remainingAmount <= 0;

                    return (
                      <div
                        key={item.id}
                        className={`grid grid-cols-[auto,1fr,1fr,1fr,0.5fr,1fr,0.5fr] gap-2 px-3 py-2 text-sm border-b hover-elevate items-center ${
                          fullyInvoiced ? "opacity-50" : ""
                        } ${isSelected ? "bg-primary/5" : ""}`}
                        data-testid={`invoice-item-row-${item.id}`}
                      >
                        <div className="flex items-center">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleItemSelection(item)}
                            disabled={fullyInvoiced}
                            data-testid={`checkbox-item-${item.id}`}
                          />
                        </div>
                        <div className="font-medium truncate" title={item.description}>
                          {item.description}
                        </div>
                        <div className="text-right">{formatCurrency(item.approvedPrice)}</div>
                        <div className="text-right">{formatCurrency(item.invoicedAmount)}</div>
                        <div className="text-right text-muted-foreground">
                          {formatPercent(item.invoicedPercent)}
                        </div>
                        <div className="text-right">
                          {isSelected ? (
                            <Input
                              type="number"
                              value={selectedItem?.thisDocumentAmount.toFixed(2) || "0"}
                              onChange={(e) => updateItemAmount(item.id, parseFloat(e.target.value) || 0)}
                              className="h-7 w-24 text-right ml-auto"
                              data-testid={`input-amount-${item.id}`}
                            />
                          ) : (
                            formatCurrency(item.remainingAmount)
                          )}
                        </div>
                        <div className="text-right text-muted-foreground">
                          {isSelected
                            ? formatPercent(selectedItem?.thisDocumentPercent || 0)
                            : formatPercent(item.remainingPercent)}
                        </div>
                      </div>
                    );
                  })}

                  <div className="grid grid-cols-[auto,1fr,1fr,1fr,0.5fr,1fr,0.5fr] gap-2 px-3 py-3 text-sm font-semibold bg-muted/30 sticky bottom-0 border-t">
                    <div></div>
                    <div>Selected Total</div>
                    <div className="text-right">
                      {formatCurrency(
                        budgetData?.budgetItems.reduce((sum, item) => sum + item.approvedPrice, 0) || 0
                      )}
                    </div>
                    <div className="text-right">
                      {formatCurrency(
                        budgetData?.budgetItems.reduce((sum, item) => sum + item.invoicedAmount, 0) || 0
                      )}
                    </div>
                    <div className="text-right">
                      {formatPercent(
                        (() => {
                          const totalApproved = budgetData?.budgetItems.reduce((sum, item) => sum + item.approvedPrice, 0) || 0;
                          const totalInvoiced = budgetData?.budgetItems.reduce((sum, item) => sum + item.invoicedAmount, 0) || 0;
                          return totalApproved > 0 ? (totalInvoiced / totalApproved) * 100 : 0;
                        })()
                      )}
                    </div>
                    <div className="text-right font-bold text-primary">{formatCurrency(selectedTotal)}</div>
                    <div className="text-right">100%</div>
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-invoice">
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            disabled={selectedItems.size === 0 || createInvoiceMutation.isPending}
            data-testid="button-create-invoice"
          >
            {createInvoiceMutation.isPending ? "Creating..." : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
