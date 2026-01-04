import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation, Link } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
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
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/components/ui/resizable";
import {
  ArrowLeft,
  Calculator,
  Save,
  Plus,
  Trash2,
  ChevronDown,
  FileText,
  Loader2,
  Settings2,
} from "lucide-react";
import type { Quote, QuoteLineItem, QuoteTakeoffParam, QuoteParamValue } from "@shared/schema";

interface LocalLineItem {
  id?: number;
  catalogItemId?: number | null;
  description: string;
  category: string | null;
  groupName?: string | null;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  amount: number;
  formula?: string | null;
  isManual: boolean;
  isTaxable?: boolean;
  sortOrder?: number;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  return d.toISOString().split("T")[0];
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
    case "accepted":
      return "badge-gradient-success";
    case "pending":
    case "sent":
      return "badge-gradient-primary";
    case "declined":
    case "rejected":
      return "badge-gradient-destructive";
    case "draft":
    default:
      return "badge-gradient-muted";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft": return "Draft";
    case "pending": return "Pending";
    case "sent": return "Sent";
    case "approved": return "Approved";
    case "accepted": return "Accepted";
    case "declined": return "Declined";
    case "rejected": return "Rejected";
    default: return status;
  }
}

export default function QuoteBuilderPage() {
  const { toast } = useToast();
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const quoteId = params.id ? parseInt(params.id) : null;
  const isNewQuote = !quoteId || isNaN(quoteId);

  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [lineItems, setLineItems] = useState<LocalLineItem[]>([]);
  const [isHeaderOpen, setIsHeaderOpen] = useState(true);
  const [isAddManualOpen, setIsAddManualOpen] = useState(false);
  const [manualItem, setManualItem] = useState({
    description: "",
    category: "",
    quantity: 1,
    unit: "each",
    unitPrice: 0,
  });

  const [quoteForm, setQuoteForm] = useState({
    title: "",
    description: "",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    customerAddress: "",
    expiryDate: "",
  });

  const { data: quote, isLoading: quoteLoading } = useQuery<Quote>({
    queryKey: ["/api/quotes", quoteId],
    enabled: !isNewQuote,
  });

  const { data: existingLineItems } = useQuery<QuoteLineItem[]>({
    queryKey: ["/api/quotes", quoteId, "items"],
    enabled: !isNewQuote,
  });

  const { data: existingParamValues } = useQuery<QuoteParamValue[]>({
    queryKey: ["/api/quotes", quoteId, "param-values"],
    enabled: !isNewQuote,
  });

  const { data: takeoffParams, isLoading: paramsLoading } = useQuery<QuoteTakeoffParam[]>({
    queryKey: ["/api/quote-takeoff-params"],
  });

  useEffect(() => {
    if (quote) {
      setQuoteForm({
        title: quote.title || "",
        description: quote.description || "",
        customerName: quote.customerName || "",
        customerEmail: quote.customerEmail || "",
        customerPhone: quote.customerPhone || "",
        customerAddress: quote.customerAddress || "",
        expiryDate: quote.expiryDate ? formatDate(quote.expiryDate) : "",
      });
    }
  }, [quote]);

  useEffect(() => {
    if (existingLineItems && existingLineItems.length > 0) {
      setLineItems(existingLineItems.map(item => ({
        id: item.id,
        catalogItemId: item.catalogItemId,
        description: item.description,
        category: item.category,
        groupName: item.groupName,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        amount: item.amount,
        formula: item.formula,
        isManual: item.isManual || false,
        isTaxable: item.isTaxable ?? true,
        sortOrder: item.sortOrder || 0,
      })));
    }
  }, [existingLineItems]);

  useEffect(() => {
    if (existingParamValues && takeoffParams) {
      const valuesMap: Record<string, string> = {};
      for (const pv of existingParamValues) {
        valuesMap[pv.parameterName] = pv.value || "";
      }
      for (const param of takeoffParams) {
        if (!(param.name in valuesMap)) {
          valuesMap[param.name] = param.defaultValue || "";
        }
      }
      setParamValues(valuesMap);
    } else if (takeoffParams) {
      const defaultValues: Record<string, string> = {};
      for (const param of takeoffParams) {
        defaultValues[param.name] = param.defaultValue || "";
      }
      setParamValues(defaultValues);
    }
  }, [existingParamValues, takeoffParams]);

  const paramsByCategory = useMemo(() => {
    if (!takeoffParams) return {};
    const groups: Record<string, QuoteTakeoffParam[]> = {};
    for (const param of takeoffParams) {
      if (!param.isActive) continue;
      const cat = param.category || "General";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(param);
    }
    for (const cat of Object.keys(groups)) {
      groups[cat].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    }
    return groups;
  }, [takeoffParams]);

  const categoryKeys = useMemo(() => Object.keys(paramsByCategory).sort(), [paramsByCategory]);

  const totals = useMemo(() => {
    const subtotal = lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const gst = subtotal * 0.1;
    const total = subtotal + gst;
    return { subtotal, gst, total };
  }, [lineItems]);

  const categoryBreakdown = useMemo(() => {
    const breakdown: Record<string, number> = {};
    for (const item of lineItems) {
      const cat = item.category || "Other";
      breakdown[cat] = (breakdown[cat] || 0) + 1;
    }
    return breakdown;
  }, [lineItems]);

  const createQuoteMutation = useMutation({
    mutationFn: async (data: Partial<Quote>) => {
      const response = await apiRequest("POST", "/api/quotes", data);
      return response.json();
    },
    onSuccess: (newQuote: Quote) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      setLocation(`/quote-builder/${newQuote.id}`);
      toast({ title: "Quote created", description: `Quote ${newQuote.quoteNumber} created successfully.` });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to create quote.", variant: "destructive" });
    },
  });

  const updateQuoteMutation = useMutation({
    mutationFn: async (data: Partial<Quote>) => {
      const response = await apiRequest("PATCH", `/api/quotes/${quoteId}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update quote.", variant: "destructive" });
    },
  });

  const calculateMutation = useMutation({
    mutationFn: async () => {
      if (isNewQuote) {
        const newQuote = await createQuoteMutation.mutateAsync({
          title: quoteForm.title || "New Quote",
          customerName: quoteForm.customerName || "Customer",
          customerEmail: quoteForm.customerEmail || null,
          customerPhone: quoteForm.customerPhone || null,
          customerAddress: quoteForm.customerAddress || null,
          description: quoteForm.description || null,
          expiryDate: quoteForm.expiryDate ? new Date(quoteForm.expiryDate) : null,
        } as any);
        return { quoteId: newQuote.id, needsRedirect: true };
      }
      const response = await apiRequest("POST", `/api/quotes/${quoteId}/calculate`, { paramValues });
      return response.json();
    },
    onSuccess: async (data: any) => {
      if (data.needsRedirect) return;
      if (data.lineItems) {
        setLineItems(data.lineItems.map((item: any) => ({
          ...item,
          isManual: item.isManual || false,
        })));
      }
      await apiRequest("POST", `/api/quotes/${quoteId}/param-values/bulk`,
        Object.entries(paramValues).map(([parameterName, value]) => ({ parameterName, value }))
      );
      toast({ title: "Calculated", description: `${data.lineItems?.length || 0} line items generated.` });
    },
    onError: (error) => {
      toast({ title: "Calculation Error", description: error.message || "Failed to calculate quote.", variant: "destructive" });
    },
  });

  const saveLineItemsMutation = useMutation({
    mutationFn: async () => {
      if (isNewQuote) {
        toast({ title: "Save Quote First", description: "Calculate the quote first to save line items.", variant: "destructive" });
        return;
      }
      await updateQuoteMutation.mutateAsync({
        title: quoteForm.title,
        description: quoteForm.description,
        customerName: quoteForm.customerName,
        customerEmail: quoteForm.customerEmail || null,
        customerPhone: quoteForm.customerPhone || null,
        customerAddress: quoteForm.customerAddress || null,
        expiryDate: quoteForm.expiryDate ? new Date(quoteForm.expiryDate) : null,
      } as any);
      const response = await apiRequest("POST", `/api/quotes/${quoteId}/save-line-items`, {
        lineItems,
        subtotal: totals.subtotal,
        gst: totals.gst,
        total: totals.total,
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (!data) return;
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({ title: "Saved", description: "Quote and line items saved successfully." });
    },
    onError: (error) => {
      toast({ title: "Save Error", description: error.message || "Failed to save quote.", variant: "destructive" });
    },
  });

  const handleParamChange = useCallback((name: string, value: string) => {
    setParamValues(prev => ({ ...prev, [name]: value }));
  }, []);

  const handleLineItemChange = useCallback((index: number, field: "quantity" | "unitPrice", value: number) => {
    setLineItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      updated[index].amount = updated[index].quantity * updated[index].unitPrice;
      return updated;
    });
  }, []);

  const handleDeleteLineItem = useCallback((index: number) => {
    setLineItems(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleAddManualItem = useCallback(() => {
    if (!manualItem.description.trim()) {
      toast({ title: "Error", description: "Description is required.", variant: "destructive" });
      return;
    }
    const newItem: LocalLineItem = {
      description: manualItem.description,
      category: manualItem.category || null,
      quantity: manualItem.quantity,
      unit: manualItem.unit || null,
      unitPrice: manualItem.unitPrice,
      amount: manualItem.quantity * manualItem.unitPrice,
      isManual: true,
      sortOrder: lineItems.length,
    };
    setLineItems(prev => [...prev, newItem]);
    setManualItem({ description: "", category: "", quantity: 1, unit: "each", unitPrice: 0 });
    setIsAddManualOpen(false);
    toast({ title: "Added", description: "Manual line item added." });
  }, [manualItem, lineItems.length, toast]);

  const isLoading = quoteLoading || paramsLoading;

  if (isLoading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between gap-4 p-4 border-b bg-background/50 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <Skeleton className="h-9 w-9" />
            <Skeleton className="h-8 w-48" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-28" />
          </div>
        </div>
        <div className="flex-1 flex p-4 gap-4">
          <div className="w-2/5">
            <Skeleton className="h-full w-full" />
          </div>
          <div className="w-3/5">
            <Skeleton className="h-full w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between gap-4 p-4 border-b bg-background/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="flex items-center gap-4 flex-wrap">
          <Link href="/quotes">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-semibold" data-testid="text-page-title">
              {isNewQuote ? "New Quote" : quote?.quoteNumber || "Quote Builder"}
            </h1>
            {!isNewQuote && quote && (
              <Badge className={getStatusBadgeClass(quote.status)} data-testid="badge-status">
                {getStatusLabel(quote.status)}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={() => calculateMutation.mutate()}
            disabled={calculateMutation.isPending}
            data-testid="button-calculate"
          >
            {calculateMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Calculator className="h-4 w-4 mr-2" />
            )}
            Calculate
          </Button>
          <Button
            className="neon-glow"
            onClick={() => saveLineItemsMutation.mutate()}
            disabled={saveLineItemsMutation.isPending || isNewQuote}
            data-testid="button-save"
          >
            {saveLineItemsMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save Quote
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          <ResizablePanel defaultSize={40} minSize={25} maxSize={60}>
            <div className="h-full overflow-y-auto p-4 space-y-4">
              <Collapsible open={isHeaderOpen} onOpenChange={setIsHeaderOpen}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" className="w-full justify-between" data-testid="button-toggle-header">
                    <span className="flex items-center gap-2">
                      <Settings2 className="h-4 w-4" />
                      Quote Details
                    </span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${isHeaderOpen ? "rotate-180" : ""}`} />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-4 space-y-4">
                  <div className="glass-panel p-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Title</Label>
                      <Input
                        id="title"
                        value={quoteForm.title}
                        onChange={(e) => setQuoteForm(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="Quote title"
                        data-testid="input-title"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={quoteForm.description}
                        onChange={(e) => setQuoteForm(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Internal notes or description"
                        rows={2}
                        data-testid="input-description"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="customerName">Client Name</Label>
                      <Input
                        id="customerName"
                        value={quoteForm.customerName}
                        onChange={(e) => setQuoteForm(prev => ({ ...prev, customerName: e.target.value }))}
                        placeholder="Customer name"
                        data-testid="input-customer-name"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="customerEmail">Email</Label>
                        <Input
                          id="customerEmail"
                          type="email"
                          value={quoteForm.customerEmail}
                          onChange={(e) => setQuoteForm(prev => ({ ...prev, customerEmail: e.target.value }))}
                          placeholder="email@example.com"
                          data-testid="input-customer-email"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="customerPhone">Phone</Label>
                        <Input
                          id="customerPhone"
                          value={quoteForm.customerPhone}
                          onChange={(e) => setQuoteForm(prev => ({ ...prev, customerPhone: e.target.value }))}
                          placeholder="Phone number"
                          data-testid="input-customer-phone"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="expiryDate">Valid Until</Label>
                      <Input
                        id="expiryDate"
                        type="date"
                        value={quoteForm.expiryDate}
                        onChange={(e) => setQuoteForm(prev => ({ ...prev, expiryDate: e.target.value }))}
                        data-testid="input-expiry-date"
                      />
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              <div className="space-y-2">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-primary flex items-center gap-2">
                  <Calculator className="h-4 w-4" />
                  Parameters
                </h2>
                <p className="text-xs text-muted-foreground">
                  Enter measurements and quantities to calculate your quote
                </p>
              </div>

              {categoryKeys.length === 0 ? (
                <div className="glass-panel p-6 text-center text-muted-foreground">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No parameters configured</p>
                  <p className="text-xs mt-1">Add parameters in the Quoting Parameters page</p>
                </div>
              ) : (
                <Accordion type="multiple" defaultValue={categoryKeys} className="space-y-2">
                  {categoryKeys.map((category) => (
                    <AccordionItem key={category} value={category} className="glass-panel border-0 rounded-lg overflow-hidden">
                      <AccordionTrigger className="px-4 py-3 text-sm font-medium" data-testid={`accordion-${category}`}>
                        {category}
                        <Badge variant="secondary" className="ml-2">
                          {paramsByCategory[category].length}
                        </Badge>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4 space-y-3">
                        {paramsByCategory[category].map((param) => (
                          <div key={param.id} className="space-y-1">
                            <Label htmlFor={`param-${param.id}`} className="text-xs flex items-center gap-2">
                              {param.name}
                              {param.unit && (
                                <span className="text-muted-foreground">({param.unit})</span>
                              )}
                            </Label>
                            {param.type === "picklist" && param.options ? (
                              <Select
                                value={paramValues[param.name] || ""}
                                onValueChange={(val) => handleParamChange(param.name, val)}
                              >
                                <SelectTrigger id={`param-${param.id}`} data-testid={`select-param-${param.id}`}>
                                  <SelectValue placeholder="Select..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {param.options.split(";").map((opt) => (
                                    <SelectItem key={opt.trim()} value={opt.trim()}>
                                      {opt.trim()}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : param.type === "number" || param.type === "area" || param.type === "linear" || param.type === "count" ? (
                              <Input
                                id={`param-${param.id}`}
                                type="number"
                                step="any"
                                value={paramValues[param.name] || ""}
                                onChange={(e) => handleParamChange(param.name, e.target.value)}
                                placeholder={`Enter ${param.name.toLowerCase()}`}
                                data-testid={`input-param-${param.id}`}
                              />
                            ) : (
                              <Input
                                id={`param-${param.id}`}
                                type="text"
                                value={paramValues[param.name] || ""}
                                onChange={(e) => handleParamChange(param.name, e.target.value)}
                                placeholder={`Enter ${param.name.toLowerCase()}`}
                                data-testid={`input-param-${param.id}`}
                              />
                            )}
                          </div>
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}

              <Button
                className="w-full neon-glow"
                onClick={() => calculateMutation.mutate()}
                disabled={calculateMutation.isPending}
                data-testid="button-calculate-bottom"
              >
                {calculateMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Calculator className="h-4 w-4 mr-2" />
                )}
                Calculate Quote
              </Button>
            </div>
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize={60} minSize={40}>
            <div className="h-full overflow-y-auto p-4 space-y-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-primary">
                    Line Items
                  </h2>
                  <Badge variant="secondary" data-testid="badge-item-count">
                    {lineItems.length} items
                  </Badge>
                  {Object.entries(categoryBreakdown).map(([cat, count]) => (
                    <Badge key={cat} variant="outline" className="text-xs">
                      {cat}: {count}
                    </Badge>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddManualOpen(true)}
                  data-testid="button-add-manual"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Manual Line
                </Button>
              </div>

              {lineItems.length === 0 ? (
                <div className="glass-panel p-12 text-center text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">No line items yet</p>
                  <p className="text-sm">Enter parameters and click Calculate to generate line items</p>
                </div>
              ) : (
                <div className="glass-panel overflow-hidden">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[200px]">Description</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead className="text-right w-24">Qty</TableHead>
                          <TableHead className="w-16">Unit</TableHead>
                          <TableHead className="text-right w-28">Unit Price</TableHead>
                          <TableHead className="text-right w-28">Amount</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {lineItems.map((item, index) => (
                          <TableRow key={index} data-testid={`row-line-item-${index}`}>
                            <TableCell className="font-medium" data-testid={`text-description-${index}`}>
                              {item.description}
                              {item.isManual && (
                                <Badge variant="outline" className="ml-2 text-xs">Manual</Badge>
                              )}
                            </TableCell>
                            <TableCell data-testid={`text-category-${index}`}>
                              {item.category || "-"}
                            </TableCell>
                            <TableCell className="text-right">
                              <Input
                                type="number"
                                step="any"
                                value={item.quantity}
                                onChange={(e) => handleLineItemChange(index, "quantity", parseFloat(e.target.value) || 0)}
                                className="w-20 text-right"
                                data-testid={`input-quantity-${index}`}
                              />
                            </TableCell>
                            <TableCell className="text-muted-foreground" data-testid={`text-unit-${index}`}>
                              {item.unit || "-"}
                            </TableCell>
                            <TableCell className="text-right">
                              <Input
                                type="number"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => handleLineItemChange(index, "unitPrice", parseFloat(e.target.value) || 0)}
                                className="w-24 text-right"
                                data-testid={`input-unit-price-${index}`}
                              />
                            </TableCell>
                            <TableCell className="text-right font-medium" data-testid={`text-amount-${index}`}>
                              {formatCurrency(item.amount)}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteLineItem(index)}
                                data-testid={`button-delete-${index}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              <div className="glass-panel p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium" data-testid="text-subtotal">
                    {formatCurrency(totals.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">GST (10%)</span>
                  <span className="font-medium" data-testid="text-gst">
                    {formatCurrency(totals.gst)}
                  </span>
                </div>
                <div className="border-t pt-3 flex justify-between items-center">
                  <span className="text-lg font-semibold">Total</span>
                  <span className="text-xl font-bold text-primary" data-testid="text-total">
                    {formatCurrency(totals.total)}
                  </span>
                </div>
              </div>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <Dialog open={isAddManualOpen} onOpenChange={setIsAddManualOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Manual Line Item</DialogTitle>
            <DialogDescription>
              Add a custom line item that isn't calculated from parameters.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="manual-description">Description</Label>
              <Input
                id="manual-description"
                value={manualItem.description}
                onChange={(e) => setManualItem(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Item description"
                data-testid="input-manual-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="manual-category">Category</Label>
                <Select
                  value={manualItem.category}
                  onValueChange={(val) => setManualItem(prev => ({ ...prev, category: val }))}
                >
                  <SelectTrigger id="manual-category" data-testid="select-manual-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Labor">Labor</SelectItem>
                    <SelectItem value="Materials">Materials</SelectItem>
                    <SelectItem value="Subcontractor">Subcontractor</SelectItem>
                    <SelectItem value="Equipment">Equipment</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="manual-unit">Unit</Label>
                <Select
                  value={manualItem.unit}
                  onValueChange={(val) => setManualItem(prev => ({ ...prev, unit: val }))}
                >
                  <SelectTrigger id="manual-unit" data-testid="select-manual-unit">
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="each">Each</SelectItem>
                    <SelectItem value="sqm">sqm</SelectItem>
                    <SelectItem value="lm">lm</SelectItem>
                    <SelectItem value="hours">Hours</SelectItem>
                    <SelectItem value="lot">Lot</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="manual-quantity">Quantity</Label>
                <Input
                  id="manual-quantity"
                  type="number"
                  step="any"
                  value={manualItem.quantity}
                  onChange={(e) => setManualItem(prev => ({ ...prev, quantity: parseFloat(e.target.value) || 0 }))}
                  data-testid="input-manual-quantity"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="manual-unit-price">Unit Price ($)</Label>
                <Input
                  id="manual-unit-price"
                  type="number"
                  step="0.01"
                  value={manualItem.unitPrice}
                  onChange={(e) => setManualItem(prev => ({ ...prev, unitPrice: parseFloat(e.target.value) || 0 }))}
                  data-testid="input-manual-unit-price"
                />
              </div>
            </div>
            <div className="text-right text-muted-foreground">
              Amount: <span className="font-medium text-foreground">{formatCurrency(manualItem.quantity * manualItem.unitPrice)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddManualOpen(false)} data-testid="button-cancel-manual">
              Cancel
            </Button>
            <Button onClick={handleAddManualItem} data-testid="button-confirm-manual">
              Add Item
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
