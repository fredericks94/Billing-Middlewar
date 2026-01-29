import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Plus, 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  Wallet,
  Lock,
  Unlock,
  Pencil,
  Trash2,
  Link2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ChevronDown,
  ChevronUp,
  Settings,
  PackagePlus,
  Library,
  Search,
  Clock,
  RefreshCw,
  Users,
  Percent,
  FileText,
  Receipt,
  ShoppingCart,
  X,
  FunctionSquare,
  Calculator,
  Download,
  Sparkles,
  PenLine,
  LinkIcon,
  Unlink,
  CircleMinus
} from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { JobtreadJob, Budget, BudgetItem, TakeoffMeasurement, MaterialCatalogItem, LaborRate, JobScopeItem } from "@shared/schema";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateDocumentFromBudgetDialog, type DocumentType } from "@/components/create-document-from-budget-dialog";
import { ParameterPicker } from "@/components/parameter-picker";

interface JobBudgetTabProps {
  jobId: string;
  job: JobtreadJob;
}

interface BudgetWithItems extends Budget {
  items?: BudgetItem[];
}

const CATEGORIES = [
  { value: "labor", label: "Labor" },
  { value: "materials", label: "Materials" },
  { value: "equipment", label: "Equipment" },
  { value: "subcontractor", label: "Subcontractor" },
  { value: "overhead", label: "Overhead" },
];

const UNITS = [
  { value: "sqm", label: "sqm" },
  { value: "lm", label: "lm" },
  { value: "each", label: "each" },
  { value: "hours", label: "hours" },
  { value: "kg", label: "kg" },
  { value: "sheets", label: "sheets" },
];

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function calculateUnitPrice(unitCost: number, marginPercent: number): number {
  const cappedMargin = Math.min(marginPercent, 99);
  if (cappedMargin <= 0) return unitCost;
  return unitCost / (1 - cappedMargin / 100);
}

function calculateProfit(extendedPrice: number, extendedCost: number): number {
  return extendedPrice - extendedCost;
}

export default function JobBudgetTab({ jobId, job }: JobBudgetTabProps) {
  const { toast } = useToast();
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [expandedBudget, setExpandedBudget] = useState(false);
  const [activeTab, setActiveTab] = useState("summary");
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);
  const [linkMeasurementOpen, setLinkMeasurementOpen] = useState(false);
  const [selectedItemForLink, setSelectedItemForLink] = useState<BudgetItem | null>(null);
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [saveToMasterCatalog, setSaveToMasterCatalog] = useState(false);
  const [budgetMarginInput, setBudgetMarginInput] = useState<string>("30");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set());
  const [createDocumentDialogOpen, setCreateDocumentDialogOpen] = useState(false);
  const [selectedDocumentType, setSelectedDocumentType] = useState<DocumentType>("quote");
  const [showFormulaColumns, setShowFormulaColumns] = useState(true);
  const [editingFormulaItemId, setEditingFormulaItemId] = useState<number | null>(null);
  const [editingFormulaType, setEditingFormulaType] = useState<'quantity' | 'unitCost' | 'unitPrice' | null>(null);
  const [formulaInputValue, setFormulaInputValue] = useState("");
  const [importScopeDialogOpen, setImportScopeDialogOpen] = useState(false);

  const numericJobId = String(job.id);

  const [itemForm, setItemForm] = useState({
    description: "",
    category: "materials",
    quantity: 1,
    unit: "each",
    unitCost: 0,
    plannedRevenue: 0,
    notes: "",
    laborRateId: null as number | null,
    marginPercent: null as number | null,
    quantitySource: "manual" as "manual" | "formula",
    quantityFormula: "" as string,
    unitCostFormula: "" as string,
    unitPriceFormula: "" as string,
    scopeItemId: null as number | null,
  });

  const { data: budgets = [], isLoading } = useQuery<Budget[]>({
    queryKey: ["/api/jobs", numericJobId, "budgets"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(numericJobId)}/budgets`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const budget = budgets[0];
  const budgetMarginPercent = budget?.marginPercent ?? 30;

  useEffect(() => {
    if (budget?.marginPercent != null) {
      setBudgetMarginInput(String(budget.marginPercent));
    }
  }, [budget?.marginPercent]);

  const { data: budgetWithItems, isLoading: itemsLoading } = useQuery<BudgetWithItems>({
    queryKey: ["/api/budgets", budget?.id],
    queryFn: async () => {
      const res = await fetch(`/api/budgets/${budget!.id}`);
      if (!res.ok) throw new Error("Failed to fetch budget items");
      return res.json();
    },
    enabled: !!budget?.id,
  });

  const { data: laborRates = [] } = useQuery<LaborRate[]>({
    queryKey: ["/api/labor-rates"],
    queryFn: async () => {
      const res = await fetch("/api/labor-rates");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: measurements = [] } = useQuery<TakeoffMeasurement[]>({
    queryKey: ["/api/takeoffs/job", jobId, "measurements"],
    queryFn: async () => {
      const takeoffsRes = await fetch(`/api/takeoffs?jobId=${encodeURIComponent(jobId)}`);
      if (!takeoffsRes.ok) return [];
      const takeoffs = await takeoffsRes.json();
      const allMeasurements: TakeoffMeasurement[] = [];
      for (const takeoff of takeoffs) {
        const measRes = await fetch(`/api/takeoffs/${takeoff.id}/measurements`);
        if (measRes.ok) {
          const meas = await measRes.json();
          allMeasurements.push(...meas);
        }
      }
      return allMeasurements;
    },
    enabled: linkMeasurementOpen,
  });

  const { data: catalogItems = [] } = useQuery<MaterialCatalogItem[]>({
    queryKey: ["/api/materials"],
    enabled: catalogDialogOpen,
  });

  const { data: scopeItems = [] } = useQuery<JobScopeItem[]>({
    queryKey: ["/api/jobs", jobId, "scope-items"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/scope-items`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const validatedScopeItems = useMemo(() => {
    return scopeItems.filter(item => item.status === "validated" && !item.isDeleted);
  }, [scopeItems]);


  interface LaborActualsData {
    jobId: string;
    totalHours: number;
    totalCost: number;
    byEmployee: Array<{ name: string; hours: number; cost: number }>;
    byTask: Record<string, { hours: number; cost: number }>;
  }

  const { data: laborActuals, isLoading: laborActualsLoading } = useQuery<LaborActualsData>({
    queryKey: ["/api/jobs", numericJobId, "labor-actuals"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(numericJobId)}/labor-actuals`);
      if (!res.ok) throw new Error("Failed to fetch labor actuals");
      return res.json();
    },
    enabled: !!numericJobId,
  });

  interface ApprovedBill {
    id: number;
    vendorName: string | null;
    invoiceNumber: string | null;
    invoiceDate: string | null;
    total: number | null;
    allocatedAmount: number;
    unallocatedAmount: number;
  }

  const { data: approvedBills = [] } = useQuery<ApprovedBill[]>({
    queryKey: ["/api/jobs", jobId, "bills"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/bills`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!jobId,
  });

  const syncLaborMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/jobs/${encodeURIComponent(numericJobId)}/sync-labor-to-budget`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", numericJobId, "labor-actuals"] });
      toast({ title: "Success", description: "Labor costs synced to budget" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to sync labor costs", variant: "destructive" });
    },
  });

  const updateBudgetMarginMutation = useMutation({
    mutationFn: async (marginPercent: number) => {
      return apiRequest("PATCH", `/api/budgets/${budget!.id}`, { marginPercent });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", numericJobId, "budgets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      toast({ title: "Success", description: "Budget margin updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update budget margin", variant: "destructive" });
    },
  });

  const filteredCatalogItems = useMemo(() => {
    if (!catalogSearch.trim()) return catalogItems;
    const search = catalogSearch.toLowerCase();
    return catalogItems.filter(item => 
      item.name.toLowerCase().includes(search) ||
      item.description?.toLowerCase().includes(search) ||
      item.category?.toLowerCase().includes(search)
    );
  }, [catalogItems, catalogSearch]);

  const pushToCatalogMutation = useMutation({
    mutationFn: async (item: BudgetItem) => {
      const effectiveMargin = item.marginPercent ?? budgetMarginPercent;
      const unitCost = item.unitCost || 0;
      const sellPrice = calculateUnitPrice(unitCost, effectiveMargin);
      const markupPct = unitCost > 0 ? ((sellPrice - unitCost) / unitCost) * 100 : effectiveMargin;
      
      return apiRequest("POST", "/api/materials", {
        name: item.description,
        description: item.notes || null,
        category: item.category === "materials" ? "Materials" : 
                  item.category === "labor" ? "Labor" :
                  item.category === "equipment" ? "Equipment" :
                  item.category === "subcontractor" ? "Subcontractor" : "Other",
        unit: item.unit || "each",
        baseCost: unitCost,
        sellPrice: sellPrice,
        markupPct: Math.round(markupPct * 100) / 100,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      toast({ title: "Added to catalog", description: "Item has been saved to the materials catalog." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add item to catalog", variant: "destructive" });
    },
  });

  const createBudgetMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/jobs/${encodeURIComponent(numericJobId)}/budgets`, { status: "draft", marginPercent: 30 });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", numericJobId, "budgets"] });
      setShowBudgetForm(false);
      setExpandedBudget(true);
      toast({ title: "Budget created", description: "Draft budget created for this job." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create budget", variant: "destructive" });
    },
  });

  const lockBudgetMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/budgets/${budget!.id}/lock`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", numericJobId, "budgets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      toast({ title: "Budget locked", description: "Budget is now locked and cannot be modified." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to lock budget", variant: "destructive" });
    },
  });

  const createQuoteFromBudgetMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/jobs/${encodeURIComponent(numericJobId)}/create-quote-from-budget`);
      return response.json();
    },
    onSuccess: (quote) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", numericJobId, "quotes"] });
      toast({ 
        title: "Quote created", 
        description: `Quote ${quote.quoteNumber} created with ${quote.lineItems?.length || 0} line items.` 
      });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to create quote from budget", variant: "destructive" });
    },
  });

  const addItemMutation = useMutation({
    mutationFn: async (data: Partial<BudgetItem>) => {
      if (budget?.status === "locked") {
        throw new Error("Cannot modify a locked budget");
      }
      return apiRequest("POST", `/api/budgets/${budget!.id}/items`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      setItemDialogOpen(false);
      resetItemForm();
      toast({ title: "Item added", description: "Budget item added successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add budget item", variant: "destructive" });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<BudgetItem> }) => {
      if (budget?.status === "locked") {
        throw new Error("Cannot modify a locked budget");
      }
      return apiRequest("PATCH", `/api/budget-items/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      setItemDialogOpen(false);
      setEditingItem(null);
      resetItemForm();
      toast({ title: "Item updated", description: "Budget item updated successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update budget item", variant: "destructive" });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id: number) => {
      if (budget?.status === "locked") {
        throw new Error("Cannot modify a locked budget");
      }
      return apiRequest("DELETE", `/api/budget-items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      toast({ title: "Item deleted", description: "Budget item removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete budget item", variant: "destructive" });
    },
  });

  const inlineUpdateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<BudgetItem> }) => {
      if (budget?.status === "locked") {
        throw new Error("Cannot modify a locked budget");
      }
      return apiRequest("PATCH", `/api/budget-items/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update budget item", variant: "destructive" });
    },
  });

  const recalculateFormulasMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/budgets/${budget!.id}/recalculate-formulas`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      toast({ title: "Success", description: "Formulas recalculated successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to recalculate formulas", variant: "destructive" });
    },
  });

  const importScopeItemsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/jobs/${encodeURIComponent(jobId)}/scope-items/import-to-budget`, {
        budgetId: budget!.id,
        includeAllValidated: true,
        defaultMarginPercent: budgetMarginPercent,
      });
      return response.json();
    },
    onSuccess: (data: { importedCount: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-items"] });
      setImportScopeDialogOpen(false);
      toast({ 
        title: "Scope Items Imported", 
        description: `Successfully imported ${data.importedCount || 0} scope items to budget.` 
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to import scope items", variant: "destructive" });
    },
  });

  const handleInlineFormulaEdit = (itemId: number, formulaType: 'quantity' | 'unitCost' | 'unitPrice', currentFormula: string | null) => {
    setEditingFormulaItemId(itemId);
    setEditingFormulaType(formulaType);
    setFormulaInputValue(currentFormula || "");
  };

  const saveInlineFormula = () => {
    if (!editingFormulaItemId || !editingFormulaType) return;
    
    const item = items.find(i => i.id === editingFormulaItemId);
    if (!item) return;

    const dataUpdate: Partial<BudgetItem> = {};
    const formulaValue = formulaInputValue.trim() || null;
    
    if (editingFormulaType === 'quantity') {
      dataUpdate.quantityFormula = formulaValue;
      dataUpdate.quantitySource = formulaValue ? "formula" : "manual";
    } else if (editingFormulaType === 'unitCost') {
      dataUpdate.unitCostFormula = formulaValue;
    } else if (editingFormulaType === 'unitPrice') {
      dataUpdate.unitPriceFormula = formulaValue;
    }
    
    inlineUpdateMutation.mutate({ id: editingFormulaItemId, data: dataUpdate });
    setEditingFormulaItemId(null);
    setEditingFormulaType(null);
    setFormulaInputValue("");
  };

  const cancelInlineFormulaEdit = () => {
    setEditingFormulaItemId(null);
    setEditingFormulaType(null);
    setFormulaInputValue("");
  };

  const resetItemForm = () => {
    setItemForm({
      description: "",
      category: "materials",
      quantity: 1,
      unit: "each",
      unitCost: 0,
      plannedRevenue: 0,
      notes: "",
      laborRateId: null,
      marginPercent: null,
      quantitySource: "manual",
      quantityFormula: "",
      unitCostFormula: "",
      unitPriceFormula: "",
      scopeItemId: null,
    });
  };

  const getScopeItemById = (id: number | null) => {
    if (!id) return null;
    return scopeItems.find(s => s.id === id) || null;
  };

  const handleScopeItemSelect = (scopeItemIdStr: string) => {
    const id = scopeItemIdStr === "none" ? null : parseInt(scopeItemIdStr);
    const scopeItem = getScopeItemById(id);
    if (scopeItem) {
      setItemForm({
        ...itemForm,
        scopeItemId: id,
        description: scopeItem.scopeDescription || scopeItem.name,
        quantity: scopeItem.finalQuantity ?? scopeItem.validatedQuantity ?? scopeItem.aiQuantity ?? 1,
        unit: scopeItem.unit || "each",
        unitCost: scopeItem.defaultUnitCost || itemForm.unitCost,
        marginPercent: scopeItem.defaultMarginPercent ?? itemForm.marginPercent,
        quantitySource: "manual",
      });
    } else {
      setItemForm({ ...itemForm, scopeItemId: null });
    }
  };

  const openAddDialog = () => {
    setEditingItem(null);
    resetItemForm();
    setItemDialogOpen(true);
  };

  const openEditDialog = (item: BudgetItem) => {
    setEditingItem(item);
    setItemForm({
      description: item.description,
      category: item.category || "materials",
      quantity: item.quantity || 1,
      unit: item.unit || "each",
      unitCost: item.unitCost || 0,
      plannedRevenue: item.plannedRevenue || 0,
      notes: item.notes || "",
      laborRateId: item.laborRateId || null,
      marginPercent: item.marginPercent || null,
      quantitySource: (item.quantitySource === "formula" ? "formula" : "manual") as "manual" | "formula",
      quantityFormula: item.quantityFormula || "",
      unitCostFormula: item.unitCostFormula || "",
      unitPriceFormula: item.unitPriceFormula || "",
      scopeItemId: item.scopeItemId || null,
    });
    setItemDialogOpen(true);
  };

  const handleSaveItem = async () => {
    const effectiveMargin = itemForm.marginPercent ?? budgetMarginPercent;
    const unitPrice = calculateUnitPrice(itemForm.unitCost, effectiveMargin);
    const plannedCost = itemForm.quantity * itemForm.unitCost;
    const plannedRevenue = itemForm.quantity * unitPrice;
    
    const data = {
      description: itemForm.description,
      category: itemForm.category,
      quantity: itemForm.quantity,
      unit: itemForm.unit,
      unitCost: itemForm.unitCost,
      plannedCost,
      plannedRevenue,
      unitPrice,
      marginPercent: itemForm.marginPercent,
      laborRateId: itemForm.laborRateId,
      notes: itemForm.notes,
      quantitySource: itemForm.scopeItemId ? "takeoff" : itemForm.quantitySource,
      quantityFormula: itemForm.quantityFormula || null,
      unitCostFormula: itemForm.unitCostFormula || null,
      unitPriceFormula: itemForm.unitPriceFormula || null,
      scopeItemId: itemForm.scopeItemId,
    };

    if (saveToMasterCatalog && !editingItem) {
      try {
        await apiRequest("POST", "/api/materials", {
          name: itemForm.description,
          description: itemForm.notes || null,
          category: itemForm.category === "materials" ? "Materials" : 
                    itemForm.category === "labor" ? "Labor" :
                    itemForm.category === "equipment" ? "Equipment" :
                    itemForm.category === "subcontractor" ? "Subcontractor" : "Other",
          unit: itemForm.unit || "each",
          baseCost: itemForm.unitCost || 0,
          sellPrice: unitPrice,
          markupPct: effectiveMargin,
        });
        toast({ title: "Added to catalog", description: "Item also saved to materials catalog." });
        queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      } catch (e) {
        console.error("Failed to save to catalog:", e);
      }
    }

    if (editingItem) {
      updateItemMutation.mutate({ id: editingItem.id, data });
    } else {
      addItemMutation.mutate(data);
    }
    setSaveToMasterCatalog(false);
  };

  const handleAddFromCatalog = (catalogItem: MaterialCatalogItem) => {
    if (budget?.status === "locked") {
      toast({ title: "Error", description: "Cannot modify a locked budget", variant: "destructive" });
      return;
    }
    
    const categoryMap: Record<string, string> = {
      "Materials": "materials",
      "Labor": "labor",
      "Equipment": "equipment",
      "Subcontractor": "subcontractor",
      "Overhead": "overhead",
    };
    
    const unitCost = catalogItem.unitCost || 0;
    const unitPrice = calculateUnitPrice(unitCost, budgetMarginPercent);
    
    const data = {
      description: catalogItem.name,
      category: categoryMap[catalogItem.category || ""] || "materials",
      quantity: 1,
      unit: catalogItem.unit || "each",
      unitCost,
      plannedCost: unitCost,
      plannedRevenue: unitPrice,
      unitPrice,
      notes: catalogItem.description || "",
      quantitySource: "manual" as const,
    };
    
    addItemMutation.mutate(data);
    setCatalogDialogOpen(false);
    setCatalogSearch("");
  };

  const handleLinkMeasurement = (item: BudgetItem) => {
    setSelectedItemForLink(item);
    setLinkMeasurementOpen(true);
  };

  const applyMeasurementLink = (measurement: TakeoffMeasurement) => {
    if (!selectedItemForLink) return;
    if (budget?.status === "locked") {
      toast({ title: "Error", description: "Cannot modify a locked budget", variant: "destructive" });
      return;
    }
    
    const quantity = measurement.value || 1;
    const unit = measurement.measurementType === "area" ? "sqm" : measurement.measurementType === "length" ? "lm" : "each";
    const unitCost = selectedItemForLink.unitCost ?? 0;
    const effectiveMargin = selectedItemForLink.marginPercent ?? budgetMarginPercent;
    const unitPrice = calculateUnitPrice(unitCost, effectiveMargin);
    const plannedCost = Number.isFinite(quantity * unitCost) ? quantity * unitCost : 0;
    const plannedRevenue = Number.isFinite(quantity * unitPrice) ? quantity * unitPrice : 0;
    
    updateItemMutation.mutate({
      id: selectedItemForLink.id,
      data: {
        takeoffMeasurementId: measurement.id,
        quantity,
        unit,
        quantitySource: "manual",
        plannedCost,
        plannedRevenue,
        unitPrice,
      },
    });
    
    setLinkMeasurementOpen(false);
    setSelectedItemForLink(null);
  };

  const handleLaborRateSelect = (laborRateId: string) => {
    const id = laborRateId === "none" ? null : parseInt(laborRateId);
    const selectedRate = laborRates.find(r => r.id === id);
    if (selectedRate) {
      setItemForm({
        ...itemForm,
        laborRateId: id,
        unitCost: selectedRate.hourlyRate,
        unit: "hours",
      });
    } else {
      setItemForm({
        ...itemForm,
        laborRateId: null,
      });
    }
  };

  const handleBudgetMarginBlur = () => {
    const newMargin = parseFloat(budgetMarginInput);
    if (!isNaN(newMargin) && newMargin !== budgetMarginPercent && newMargin >= 0 && newMargin < 100) {
      updateBudgetMarginMutation.mutate(newMargin);
    } else {
      setBudgetMarginInput(String(budgetMarginPercent));
    }
  };

  const items = budgetWithItems?.items || [];

  const importableScopeItems = useMemo(() => {
    const linkedScopeItemIds = new Set(items.filter(i => i.scopeItemId).map(i => i.scopeItemId));
    return validatedScopeItems.filter(item => !linkedScopeItemIds.has(item.id));
  }, [validatedScopeItems, items]);
  
  const summary = useMemo(() => {
    let totalPlannedCost = 0;
    let totalPlannedRevenue = 0;
    
    items.forEach(item => {
      const qty = item.quantity || 0;
      const unitCost = item.unitCost || 0;
      const effectiveMargin = item.marginPercent ?? budgetMarginPercent;
      const unitPrice = calculateUnitPrice(unitCost, effectiveMargin);
      
      totalPlannedCost += qty * unitCost;
      totalPlannedRevenue += qty * unitPrice;
    });
    
    const budgetItemActual = items.reduce((sum, i) => sum + (i.actualCost || 0), 0);
    const laborCostFromTimesheets = laborActuals?.totalCost || 0;
    
    const totalBillsCost = approvedBills.reduce((sum, bill) => sum + (bill.total || 0), 0);
    const allocatedBillsCost = approvedBills.reduce((sum, bill) => sum + (bill.allocatedAmount || 0), 0);
    const unallocatedBillsCost = approvedBills.reduce((sum, bill) => sum + (bill.unallocatedAmount || 0), 0);
    
    const totalActual = budgetItemActual + laborCostFromTimesheets + unallocatedBillsCost;
    const totalProfit = totalPlannedRevenue - totalPlannedCost;
    const variance = totalPlannedCost - totalActual;
    const marginPercent = totalPlannedRevenue > 0 ? (totalProfit / totalPlannedRevenue) * 100 : 0;
    
    const byCategory = CATEGORIES.map(cat => {
      const planned = items.filter(i => i.category === cat.value).reduce((sum, i) => sum + (i.plannedCost || 0), 0);
      let actual = items.filter(i => i.category === cat.value).reduce((sum, i) => sum + (i.actualCost || 0), 0);
      if (cat.value === "labor") {
        actual += laborCostFromTimesheets;
      }
      return { category: cat.label, planned, actual };
    });

    return { 
      totalPlannedCost, 
      totalPlannedRevenue,
      totalProfit,
      totalActual, 
      variance, 
      marginPercent, 
      byCategory, 
      laborCostFromTimesheets,
      totalBillsCost,
      allocatedBillsCost,
      unallocatedBillsCost,
      billsCount: approvedBills.length,
    };
  }, [items, laborActuals, approvedBills, budgetMarginPercent]);

  const isLocked = budget?.status === "locked";

  const formCalculations = useMemo(() => {
    const effectiveMargin = itemForm.marginPercent ?? budgetMarginPercent;
    const unitPrice = calculateUnitPrice(itemForm.unitCost, effectiveMargin);
    const extendedCost = itemForm.quantity * itemForm.unitCost;
    const extendedPrice = itemForm.quantity * unitPrice;
    const profit = extendedPrice - extendedCost;
    return { unitPrice, extendedCost, extendedPrice, profit, effectiveMargin };
  }, [itemForm.quantity, itemForm.unitCost, itemForm.marginPercent, budgetMarginPercent]);

  const selectedItems = useMemo(() => {
    return items.filter(item => selectedItemIds.has(item.id));
  }, [items, selectedItemIds]);

  const selectedItemsTotal = useMemo(() => {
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
    return { totalCost, totalPrice };
  }, [selectedItems, budgetMarginPercent]);

  const toggleItemSelection = (itemId: number) => {
    setSelectedItemIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const selectAllItems = () => {
    setSelectedItemIds(new Set(items.map(item => item.id)));
  };

  const clearSelection = () => {
    setSelectedItemIds(new Set());
  };

  const allItemsSelected = items.length > 0 && selectedItemIds.size === items.length;
  const someItemsSelected = selectedItemIds.size > 0 && selectedItemIds.size < items.length;

  const handleCreateDocument = (docType: DocumentType) => {
    setSelectedDocumentType(docType);
    setCreateDocumentDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="grid grid-cols-3 gap-4">
            <div className="h-24 bg-muted rounded"></div>
            <div className="h-24 bg-muted rounded"></div>
            <div className="h-24 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">Budget</h2>
        {!budget && !showBudgetForm && (
          <Button onClick={() => setShowBudgetForm(true)} data-testid="button-create-budget">
            <Plus className="h-4 w-4 mr-2" />
            Create Budget
          </Button>
        )}
        {budget && (
          <div className="flex items-center gap-2">
            <Badge 
              variant={isLocked ? "default" : "secondary"}
              data-testid="badge-budget-status"
            >
              {isLocked ? <Lock className="h-3 w-3 mr-1" /> : <Unlock className="h-3 w-3 mr-1" />}
              {isLocked ? "Locked" : "Draft"}
            </Badge>
            <Button 
              variant="outline"
              onClick={() => setExpandedBudget(!expandedBudget)}
              disabled={itemsLoading}
              data-testid="button-edit-budget"
            >
              {itemsLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Settings className="h-4 w-4 mr-2" />
              )}
              {expandedBudget ? "Collapse" : "Manage Budget"}
            </Button>
          </div>
        )}
      </div>

      {!budget && !showBudgetForm ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
              <DollarSign className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2">No Budget Set</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Create a budget to track labor, materials, and overhead costs for this job.
            </p>
            <Button onClick={() => setShowBudgetForm(true)} data-testid="button-setup-budget">
              <Wallet className="h-4 w-4 mr-2" />
              Set Up Budget
            </Button>
          </CardContent>
        </Card>
      ) : !budget && showBudgetForm ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <DollarSign className="h-5 w-5 text-primary" />
              </div>
              <div>
                <span>Create Budget</span>
                <p className="text-sm font-normal text-muted-foreground mt-0.5">{job.name}</p>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Create a budget to track costs, revenue, and profitability for this job.
              You can add line items after creating the budget.
            </p>
            <div className="flex items-center gap-3">
              <Button 
                onClick={() => createBudgetMutation.mutate()} 
                disabled={createBudgetMutation.isPending}
                data-testid="button-confirm-create-budget"
              >
                {createBudgetMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                Create Budget
              </Button>
              <Button variant="outline" onClick={() => setShowBudgetForm(false)} data-testid="button-cancel-create">
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : budget && (
        <>
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Percent className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="budget-margin" className="text-sm font-medium whitespace-nowrap">Budget Margin:</Label>
                    <div className="flex items-center gap-1">
                      <Input
                        id="budget-margin"
                        type="number"
                        step="1"
                        min="0"
                        max="99"
                        value={budgetMarginInput}
                        onChange={(e) => setBudgetMarginInput(e.target.value)}
                        onBlur={handleBudgetMarginBlur}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleBudgetMarginBlur(); }}
                        className="w-16 h-8 text-center"
                        disabled={isLocked || updateBudgetMarginMutation.isPending}
                        data-testid="input-budget-margin"
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" data-testid="button-budget-settings">
                        <Settings className="h-4 w-4 mr-2" />
                        Settings
                        <ChevronDown className="h-4 w-4 ml-2" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      <DropdownMenuLabel>View Options</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        onClick={() => setShowFormulaColumns(!showFormulaColumns)}
                        data-testid="menu-toggle-formula-columns"
                      >
                        <FunctionSquare className="h-4 w-4 mr-2" />
                        {showFormulaColumns ? "Hide" : "Show"} Formula Columns
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuItem 
                        onClick={() => recalculateFormulasMutation.mutate()}
                        disabled={recalculateFormulasMutation.isPending || !budget}
                        data-testid="button-recalculate-formulas"
                      >
                        {recalculateFormulasMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Calculator className="h-4 w-4 mr-2" />
                        )}
                        Recalculate Formulas
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="flex flex-wrap items-center gap-6">
                  <div className="text-center">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Cost</p>
                    <p className="text-lg font-bold" data-testid="text-total-cost">{formatCurrency(summary.totalPlannedCost)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Revenue</p>
                    <p className="text-lg font-bold text-green-600 dark:text-green-400" data-testid="text-total-revenue">{formatCurrency(summary.totalPlannedRevenue)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Profit</p>
                    <p className={`text-lg font-bold ${summary.totalProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`} data-testid="text-total-profit">
                      {formatCurrency(summary.totalProfit)}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Planned Cost</p>
                    <p className="text-2xl font-bold mt-1" data-testid="text-planned-cost">{formatCurrency(summary.totalPlannedCost)}</p>
                  </div>
                  <div className="p-2.5 bg-primary/10 dark:bg-primary/20 rounded-lg shrink-0">
                    <DollarSign className="h-5 w-5 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Actual Cost</p>
                    <p className="text-2xl font-bold text-orange-600 dark:text-orange-400 mt-1" data-testid="text-actual-cost">
                      {formatCurrency(summary.totalActual)}
                    </p>
                  </div>
                  <div className="p-2.5 bg-orange-500/10 dark:bg-orange-500/20 rounded-lg shrink-0">
                    <TrendingDown className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Variance</p>
                    <p className={`text-2xl font-bold flex items-center gap-1 mt-1 ${
                      summary.variance >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                    }`} data-testid="text-variance">
                      {summary.variance >= 0 ? "+" : ""}{formatCurrency(summary.variance)}
                    </p>
                  </div>
                  <div className={`p-2.5 rounded-lg shrink-0 ${
                    summary.variance >= 0 ? "bg-green-500/10 dark:bg-green-500/20" : "bg-red-500/10 dark:bg-red-500/20"
                  }`}>
                    {summary.variance >= 0 ? (
                      <TrendingUp className="h-5 w-5 text-green-600 dark:text-green-400" />
                    ) : (
                      <TrendingDown className="h-5 w-5 text-red-600 dark:text-red-400" />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Margin</p>
                    <p className="text-2xl font-bold mt-1" data-testid="text-margin">
                      {summary.marginPercent.toFixed(1)}%
                    </p>
                  </div>
                  <div className="p-2.5 bg-blue-500/10 dark:bg-blue-500/20 rounded-lg shrink-0">
                    <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Collapsible open={expandedBudget} onOpenChange={setExpandedBudget}>
            <CollapsibleTrigger asChild>
              <Card className="cursor-pointer hover-elevate">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Settings className="h-5 w-5 text-muted-foreground" />
                      <span className="font-medium">Budget Management</span>
                      <Badge variant="outline">{items.length} items</Badge>
                    </div>
                    {expandedBudget ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </CardContent>
              </Card>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-4 space-y-4">
              {itemsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-muted-foreground">Loading budget items...</span>
                </div>
              ) : (
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList>
                  <TabsTrigger value="summary" data-testid="tab-summary">Summary</TabsTrigger>
                  <TabsTrigger value="items" data-testid="tab-items">Line Items</TabsTrigger>
                  <TabsTrigger value="actuals" data-testid="tab-actuals">Actuals</TabsTrigger>
                </TabsList>

                <TabsContent value="summary" className="mt-4 space-y-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Cost by Category</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {summary.byCategory.filter(c => c.planned > 0 || c.actual > 0).map(cat => {
                          const percent = cat.planned > 0 ? (cat.actual / cat.planned) * 100 : 0;
                          return (
                            <div key={cat.category} className="space-y-1">
                              <div className="flex items-center justify-between text-sm">
                                <span>{cat.category}</span>
                                <span className="text-muted-foreground">
                                  {formatCurrency(cat.actual)} / {formatCurrency(cat.planned)}
                                </span>
                              </div>
                              <div className="h-2 bg-muted rounded-full overflow-hidden">
                                <div 
                                  className={`h-full rounded-full transition-all ${
                                    percent > 100 ? "bg-red-500" : percent > 80 ? "bg-amber-500" : "bg-green-500"
                                  }`}
                                  style={{ width: `${Math.min(percent, 100)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                        {summary.byCategory.every(c => c.planned === 0 && c.actual === 0) && (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            No budget items added yet
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Budget Status</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-3">
                        {isLocked ? (
                          <>
                            <CheckCircle2 className="h-5 w-5 text-green-600" />
                            <div>
                              <p className="font-medium">Budget Locked</p>
                              <p className="text-sm text-muted-foreground">
                                Locked on {budget.lockedAt ? new Date(budget.lockedAt).toLocaleDateString() : "N/A"}
                              </p>
                            </div>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-5 w-5 text-amber-500" />
                            <div className="flex-1">
                              <p className="font-medium">Draft Budget</p>
                              <p className="text-sm text-muted-foreground">
                                Lock the budget before marking the job as Active
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button 
                                variant="outline" 
                                onClick={() => lockBudgetMutation.mutate()}
                                disabled={lockBudgetMutation.isPending || items.length === 0}
                                data-testid="button-lock-budget"
                              >
                                {lockBudgetMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <Lock className="h-4 w-4 mr-2" />
                                )}
                                Lock Budget
                              </Button>
                              <Button 
                                onClick={() => createQuoteFromBudgetMutation.mutate()}
                                disabled={createQuoteFromBudgetMutation.isPending || items.length === 0}
                                data-testid="button-create-quote-from-budget"
                              >
                                {createQuoteFromBudgetMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <FileText className="h-4 w-4 mr-2" />
                                )}
                                Create Quote
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="items" className="mt-4 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-medium">Budget Line Items</h3>
                    {!isLocked && (
                      <div className="flex items-center gap-2">
                        {importableScopeItems.length > 0 && (
                          <Button 
                            variant="outline" 
                            onClick={() => setImportScopeDialogOpen(true)} 
                            data-testid="button-import-scope-items"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Import Scope Items
                            <Badge variant="secondary" className="ml-2">{importableScopeItems.length}</Badge>
                          </Button>
                        )}
                        <Button 
                          variant="outline" 
                          onClick={() => setCatalogDialogOpen(true)} 
                          data-testid="button-add-from-catalog"
                        >
                          <Library className="h-4 w-4 mr-2" />
                          Add from Catalog
                        </Button>
                        <Button onClick={openAddDialog} data-testid="button-add-budget-item">
                          <Plus className="h-4 w-4 mr-2" />
                          Add Item
                        </Button>
                      </div>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <Card>
                      <CardContent className="py-8 text-center">
                        <p className="text-muted-foreground">No budget items yet</p>
                        {!isLocked && (
                          <Button variant="outline" className="mt-4" onClick={openAddDialog}>
                            <Plus className="h-4 w-4 mr-2" />
                            Add First Item
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  ) : (
                    <Card className="overflow-hidden">
                      <ScrollArea className="w-full">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[40px]">
                                <Checkbox
                                  checked={allItemsSelected}
                                  ref={(el) => {
                                    if (el) {
                                      (el as unknown as HTMLInputElement).indeterminate = someItemsSelected;
                                    }
                                  }}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      selectAllItems();
                                    } else {
                                      clearSelection();
                                    }
                                  }}
                                  data-testid="checkbox-select-all"
                                  aria-label="Select all items"
                                />
                              </TableHead>
                              <TableHead className="min-w-[180px]">Description</TableHead>
                              <TableHead className="min-w-[100px]">Category</TableHead>
                              <TableHead className="text-right min-w-[80px]">Qty</TableHead>
                              {showFormulaColumns && (
                                <TableHead className="text-center min-w-[120px]">
                                  <div className="flex items-center justify-center gap-1">
                                    <FunctionSquare className="h-3 w-3" />
                                    Qty Formula
                                  </div>
                                </TableHead>
                              )}
                              <TableHead className="text-right min-w-[100px]">Unit Cost</TableHead>
                              {showFormulaColumns && (
                                <TableHead className="text-center min-w-[120px]">
                                  <div className="flex items-center justify-center gap-1">
                                    <FunctionSquare className="h-3 w-3" />
                                    Cost Formula
                                  </div>
                                </TableHead>
                              )}
                              <TableHead className="text-right min-w-[100px]">Unit Price</TableHead>
                              {showFormulaColumns && (
                                <TableHead className="text-center min-w-[120px]">
                                  <div className="flex items-center justify-center gap-1">
                                    <FunctionSquare className="h-3 w-3" />
                                    Price Formula
                                  </div>
                                </TableHead>
                              )}
                              <TableHead className="text-right min-w-[110px]">Ext. Cost</TableHead>
                              <TableHead className="text-right min-w-[110px]">Ext. Price</TableHead>
                              <TableHead className="text-right min-w-[100px]">Profit</TableHead>
                              <TableHead className="text-right min-w-[80px]">Margin %</TableHead>
                              <TableHead className="w-[120px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {items.map((item) => {
                              const qty = item.quantity || 0;
                              const unitCost = item.unitCost || 0;
                              const effectiveMargin = item.marginPercent ?? budgetMarginPercent;
                              const unitPrice = calculateUnitPrice(unitCost, effectiveMargin);
                              const extendedCost = qty * unitCost;
                              const extendedPrice = qty * unitPrice;
                              const profit = extendedPrice - extendedCost;
                              
                              const isSelected = selectedItemIds.has(item.id);
                              return (
                                <TableRow 
                                  key={item.id} 
                                  data-testid={`row-budget-item-${item.id}`}
                                  className={isSelected ? "bg-primary/5" : ""}
                                >
                                  <TableCell>
                                    <Checkbox
                                      checked={isSelected}
                                      onCheckedChange={() => toggleItemSelection(item.id)}
                                      data-testid={`checkbox-item-${item.id}`}
                                      aria-label={`Select ${item.description}`}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-2">
                                      {item.scopeItemId ? (
                                        <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" data-testid={`linked-scope-${item.scopeItemId}`} />
                                      ) : item.takeoffMeasurementId ? (
                                        <Link2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                      ) : (
                                        <CircleMinus className="h-4 w-4 text-muted-foreground shrink-0" />
                                      )}
                                      <span className="truncate max-w-[140px]">{item.description}</span>
                                      {item.scopeItemId && (
                                        (() => {
                                          const linkedScope = getScopeItemById(item.scopeItemId);
                                          return linkedScope ? (
                                            <Badge variant="outline" className="text-xs shrink-0">
                                              {linkedScope.isFromAi ? (
                                                <Sparkles className="h-3 w-3 mr-1 text-purple-500" />
                                              ) : (
                                                <PenLine className="h-3 w-3 mr-1" />
                                              )}
                                              {linkedScope.isFromAi ? "AI" : "Manual"}
                                            </Badge>
                                          ) : null;
                                        })()
                                      )}
                                      {!item.scopeItemId && item.takeoffMeasurementId && (
                                        <Badge variant="outline" className="text-xs shrink-0">
                                          <Link2 className="h-3 w-3 mr-1" />
                                          Takeoff
                                        </Badge>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="secondary" className="capitalize">
                                      {item.category || "Other"}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {!isLocked ? (
                                      <div className="flex items-center justify-end gap-1">
                                        {item.quantitySource === "formula" && item.quantityFormula && (
                                          <FunctionSquare className="h-3 w-3 text-blue-500 shrink-0" />
                                        )}
                                        <Input
                                          type="number"
                                          step="0.01"
                                          value={qty}
                                          onChange={(e) => {
                                            const newQty = parseFloat(e.target.value) || 0;
                                            const newExtCost = newQty * unitCost;
                                            const newExtPrice = newQty * unitPrice;
                                            inlineUpdateMutation.mutate({
                                              id: item.id,
                                              data: { 
                                                quantity: newQty, 
                                                plannedCost: newExtCost,
                                                plannedRevenue: newExtPrice,
                                                quantitySource: "manual",
                                              }
                                            });
                                          }}
                                          className="w-16 h-7 text-right text-sm"
                                          data-testid={`input-qty-${item.id}`}
                                        />
                                      </div>
                                    ) : (
                                      <span>{qty} {item.unit}</span>
                                    )}
                                  </TableCell>
                                  {showFormulaColumns && (
                                    <TableCell className="text-center">
                                      <Popover 
                                        open={editingFormulaItemId === item.id && editingFormulaType === 'quantity'} 
                                        onOpenChange={(open) => {
                                          if (!open) cancelInlineFormulaEdit();
                                        }}
                                      >
                                        <PopoverTrigger asChild>
                                          <Button 
                                            variant="ghost" 
                                            size="sm"
                                            className="h-7 px-2 text-xs font-mono"
                                            onClick={() => handleInlineFormulaEdit(item.id, 'quantity', item.quantityFormula || null)}
                                            disabled={isLocked}
                                            data-testid={`button-qty-formula-${item.id}`}
                                          >
                                            {item.quantityFormula ? (
                                              <Badge variant="outline" className="text-xs font-mono">
                                                <FunctionSquare className="h-3 w-3 mr-1" />
                                                {item.quantityFormula}
                                              </Badge>
                                            ) : (
                                              <span className="text-muted-foreground">+ Add</span>
                                            )}
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-64 p-3" align="center">
                                          <div className="space-y-2">
                                            <Label className="text-xs font-medium">Quantity Formula</Label>
                                            <div className="flex items-center gap-1">
                                              <Input
                                                value={formulaInputValue}
                                                onChange={(e) => setFormulaInputValue(e.target.value)}
                                                placeholder="e.g., {Living Room}"
                                                className="h-8 text-sm font-mono"
                                                data-testid={`input-qty-formula-${item.id}`}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') saveInlineFormula();
                                                  if (e.key === 'Escape') cancelInlineFormulaEdit();
                                                }}
                                                autoFocus
                                              />
                                              <ParameterPicker
                                                jobId={numericJobId}
                                                onSelect={(ref) => setFormulaInputValue(prev => prev + ref)}
                                                triggerClassName="h-8 w-8"
                                              />
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                              Use {"{Reference}"} syntax to link to measurements
                                            </p>
                                            <div className="flex gap-2 justify-end">
                                              <Button 
                                                variant="outline" 
                                                size="sm" 
                                                onClick={cancelInlineFormulaEdit}
                                                data-testid={`button-cancel-qty-formula-${item.id}`}
                                              >
                                                Cancel
                                              </Button>
                                              <Button 
                                                size="sm" 
                                                onClick={saveInlineFormula}
                                                data-testid={`button-save-qty-formula-${item.id}`}
                                              >
                                                Save
                                              </Button>
                                            </div>
                                          </div>
                                        </PopoverContent>
                                      </Popover>
                                    </TableCell>
                                  )}
                                  <TableCell className="text-right">
                                    {!isLocked ? (
                                      <div className="flex items-center justify-end gap-1">
                                        {item.unitCostFormula && (
                                          <FunctionSquare className="h-3 w-3 text-blue-500 shrink-0" />
                                        )}
                                        <Input
                                          type="number"
                                          step="0.01"
                                          value={unitCost}
                                          onChange={(e) => {
                                            const newUnitCost = parseFloat(e.target.value) || 0;
                                            const newUnitPrice = calculateUnitPrice(newUnitCost, effectiveMargin);
                                            const newExtCost = qty * newUnitCost;
                                            const newExtPrice = qty * newUnitPrice;
                                            inlineUpdateMutation.mutate({
                                              id: item.id,
                                              data: { 
                                                unitCost: newUnitCost, 
                                                unitPrice: newUnitPrice,
                                                plannedCost: newExtCost,
                                                plannedRevenue: newExtPrice,
                                                unitCostFormula: null,
                                              }
                                            });
                                          }}
                                          className="w-20 h-7 text-right text-sm"
                                          data-testid={`input-unit-cost-${item.id}`}
                                        />
                                      </div>
                                    ) : (
                                      formatCurrency(unitCost)
                                    )}
                                  </TableCell>
                                  {showFormulaColumns && (
                                    <TableCell className="text-center">
                                      <Popover 
                                        open={editingFormulaItemId === item.id && editingFormulaType === 'unitCost'} 
                                        onOpenChange={(open) => {
                                          if (!open) cancelInlineFormulaEdit();
                                        }}
                                      >
                                        <PopoverTrigger asChild>
                                          <Button 
                                            variant="ghost" 
                                            size="sm"
                                            className="h-7 px-2 text-xs font-mono"
                                            onClick={() => handleInlineFormulaEdit(item.id, 'unitCost', item.unitCostFormula || null)}
                                            disabled={isLocked}
                                            data-testid={`button-cost-formula-${item.id}`}
                                          >
                                            {item.unitCostFormula ? (
                                              <Badge variant="outline" className="text-xs font-mono">
                                                <FunctionSquare className="h-3 w-3 mr-1" />
                                                {item.unitCostFormula}
                                              </Badge>
                                            ) : (
                                              <span className="text-muted-foreground">+ Add</span>
                                            )}
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-64 p-3" align="center">
                                          <div className="space-y-2">
                                            <Label className="text-xs font-medium">Unit Cost Formula</Label>
                                            <div className="flex items-center gap-1">
                                              <Input
                                                value={formulaInputValue}
                                                onChange={(e) => setFormulaInputValue(e.target.value)}
                                                placeholder="e.g., {Base Rate} * 1.1"
                                                className="h-8 text-sm font-mono"
                                                data-testid={`input-cost-formula-${item.id}`}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') saveInlineFormula();
                                                  if (e.key === 'Escape') cancelInlineFormulaEdit();
                                                }}
                                                autoFocus
                                              />
                                              <ParameterPicker
                                                jobId={numericJobId}
                                                onSelect={(ref) => setFormulaInputValue(prev => prev + ref)}
                                                triggerClassName="h-8 w-8"
                                              />
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                              Use {"{Reference}"} syntax for dynamic values
                                            </p>
                                            <div className="flex gap-2 justify-end">
                                              <Button 
                                                variant="outline" 
                                                size="sm" 
                                                onClick={cancelInlineFormulaEdit}
                                                data-testid={`button-cancel-cost-formula-${item.id}`}
                                              >
                                                Cancel
                                              </Button>
                                              <Button 
                                                size="sm" 
                                                onClick={saveInlineFormula}
                                                data-testid={`button-save-cost-formula-${item.id}`}
                                              >
                                                Save
                                              </Button>
                                            </div>
                                          </div>
                                        </PopoverContent>
                                      </Popover>
                                    </TableCell>
                                  )}
                                  <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-1">
                                      {item.unitPriceFormula && (
                                        <FunctionSquare className="h-3 w-3 text-blue-500 shrink-0" />
                                      )}
                                      {formatCurrency(unitPrice)}
                                    </div>
                                  </TableCell>
                                  {showFormulaColumns && (
                                    <TableCell className="text-center">
                                      <Popover 
                                        open={editingFormulaItemId === item.id && editingFormulaType === 'unitPrice'} 
                                        onOpenChange={(open) => {
                                          if (!open) cancelInlineFormulaEdit();
                                        }}
                                      >
                                        <PopoverTrigger asChild>
                                          <Button 
                                            variant="ghost" 
                                            size="sm"
                                            className="h-7 px-2 text-xs font-mono"
                                            onClick={() => handleInlineFormulaEdit(item.id, 'unitPrice', item.unitPriceFormula || null)}
                                            disabled={isLocked}
                                            data-testid={`button-price-formula-${item.id}`}
                                          >
                                            {item.unitPriceFormula ? (
                                              <Badge variant="outline" className="text-xs font-mono">
                                                <FunctionSquare className="h-3 w-3 mr-1" />
                                                {item.unitPriceFormula}
                                              </Badge>
                                            ) : (
                                              <span className="text-muted-foreground">+ Add</span>
                                            )}
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-64 p-3" align="center">
                                          <div className="space-y-2">
                                            <Label className="text-xs font-medium">Unit Price Formula</Label>
                                            <div className="flex items-center gap-1">
                                              <Input
                                                value={formulaInputValue}
                                                onChange={(e) => setFormulaInputValue(e.target.value)}
                                                placeholder="e.g., {Cost} * 1.3"
                                                className="h-8 text-sm font-mono"
                                                data-testid={`input-price-formula-${item.id}`}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') saveInlineFormula();
                                                  if (e.key === 'Escape') cancelInlineFormulaEdit();
                                                }}
                                                autoFocus
                                              />
                                              <ParameterPicker
                                                jobId={numericJobId}
                                                onSelect={(ref) => setFormulaInputValue(prev => prev + ref)}
                                                triggerClassName="h-8 w-8"
                                              />
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                              Use {"{Reference}"} syntax for dynamic values
                                            </p>
                                            <div className="flex gap-2 justify-end">
                                              <Button 
                                                variant="outline" 
                                                size="sm" 
                                                onClick={cancelInlineFormulaEdit}
                                                data-testid={`button-cancel-price-formula-${item.id}`}
                                              >
                                                Cancel
                                              </Button>
                                              <Button 
                                                size="sm" 
                                                onClick={saveInlineFormula}
                                                data-testid={`button-save-price-formula-${item.id}`}
                                              >
                                                Save
                                              </Button>
                                            </div>
                                          </div>
                                        </PopoverContent>
                                      </Popover>
                                    </TableCell>
                                  )}
                                  <TableCell className="text-right font-medium">
                                    {formatCurrency(extendedCost)}
                                  </TableCell>
                                  <TableCell className="text-right font-medium text-green-600 dark:text-green-400">
                                    {formatCurrency(extendedPrice)}
                                  </TableCell>
                                  <TableCell className={`text-right font-medium ${
                                    profit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                                  }`}>
                                    {formatCurrency(profit)}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {!isLocked ? (
                                      <Input
                                        type="number"
                                        step="1"
                                        min="0"
                                        max="99"
                                        value={item.marginPercent ?? budgetMarginPercent}
                                        onChange={(e) => {
                                          const newMargin = parseFloat(e.target.value) || budgetMarginPercent;
                                          const newUnitPrice = calculateUnitPrice(unitCost, newMargin);
                                          const newExtPrice = qty * newUnitPrice;
                                          inlineUpdateMutation.mutate({
                                            id: item.id,
                                            data: { 
                                              marginPercent: newMargin,
                                              unitPrice: newUnitPrice,
                                              plannedRevenue: newExtPrice,
                                            }
                                          });
                                        }}
                                        className="w-14 h-7 text-right text-sm"
                                        data-testid={`input-margin-${item.id}`}
                                      />
                                    ) : (
                                      <span>{effectiveMargin.toFixed(0)}%</span>
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-1">
                                      <Button 
                                        variant="ghost" 
                                        size="icon"
                                        onClick={() => pushToCatalogMutation.mutate(item)}
                                        disabled={pushToCatalogMutation.isPending}
                                        title="Save to Catalog"
                                        data-testid={`button-push-catalog-${item.id}`}
                                      >
                                        <PackagePlus className="h-4 w-4" />
                                      </Button>
                                      {!isLocked && (
                                        <>
                                          <Button 
                                            variant="ghost" 
                                            size="icon"
                                            onClick={() => handleLinkMeasurement(item)}
                                            title="Link to Measurement"
                                            data-testid={`button-link-${item.id}`}
                                          >
                                            <Link2 className="h-4 w-4" />
                                          </Button>
                                          <Button 
                                            variant="ghost" 
                                            size="icon"
                                            onClick={() => openEditDialog(item)}
                                            title="Edit Item"
                                            data-testid={`button-edit-${item.id}`}
                                          >
                                            <Pencil className="h-4 w-4" />
                                          </Button>
                                          <Button 
                                            variant="ghost" 
                                            size="icon"
                                            onClick={() => deleteItemMutation.mutate(item.id)}
                                            title="Delete Item"
                                            data-testid={`button-delete-${item.id}`}
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </ScrollArea>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="actuals" className="mt-4 space-y-4">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
                      <CardTitle className="text-sm font-medium">Labor Actuals (from Timesheets)</CardTitle>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => syncLaborMutation.mutate()}
                        disabled={syncLaborMutation.isPending}
                        data-testid="button-sync-labor"
                      >
                        {syncLaborMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4 mr-2" />
                        )}
                        Sync to Budget
                      </Button>
                    </CardHeader>
                    <CardContent>
                      {laborActualsLoading ? (
                        <div className="flex items-center justify-center py-6">
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                          <span className="ml-2 text-sm text-muted-foreground">Loading labor data...</span>
                        </div>
                      ) : laborActuals && laborActuals.totalHours > 0 ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="p-3 rounded-lg bg-blue-500/10 dark:bg-blue-500/20">
                              <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Hours</p>
                              </div>
                              <p className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                                {laborActuals.totalHours.toFixed(1)} hrs
                              </p>
                            </div>
                            <div className="p-3 rounded-lg bg-green-500/10 dark:bg-green-500/20">
                              <div className="flex items-center gap-2">
                                <DollarSign className="h-4 w-4 text-green-600 dark:text-green-400" />
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Labor Cost</p>
                              </div>
                              <p className="text-xl font-bold text-green-600 dark:text-green-400 mt-1">
                                {formatCurrency(laborActuals.totalCost)}
                              </p>
                            </div>
                          </div>
                          
                          {laborActuals.byEmployee.length > 0 && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Users className="h-4 w-4 text-muted-foreground" />
                                <h4 className="text-sm font-medium">By Employee</h4>
                              </div>
                              <div className="rounded-md border">
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>Employee</TableHead>
                                      <TableHead className="text-right">Hours</TableHead>
                                      <TableHead className="text-right">Cost</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {laborActuals.byEmployee.map((emp, idx) => (
                                      <TableRow key={idx}>
                                        <TableCell>{emp.name}</TableCell>
                                        <TableCell className="text-right">{emp.hours.toFixed(1)}</TableCell>
                                        <TableCell className="text-right">{formatCurrency(emp.cost)}</TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            </div>
                          )}

                          {Object.keys(laborActuals.byTask).length > 0 && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Settings className="h-4 w-4 text-muted-foreground" />
                                <h4 className="text-sm font-medium">By Task</h4>
                              </div>
                              <div className="rounded-md border">
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>Task</TableHead>
                                      <TableHead className="text-right">Hours</TableHead>
                                      <TableHead className="text-right">Cost</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {Object.entries(laborActuals.byTask).map(([task, data]) => (
                                      <TableRow key={task}>
                                        <TableCell className="capitalize">{task}</TableCell>
                                        <TableCell className="text-right">{data.hours.toFixed(1)}</TableCell>
                                        <TableCell className="text-right">{formatCurrency(data.cost)}</TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-6 text-muted-foreground">
                          <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p>No approved timesheet entries for this job yet</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm font-medium">Vendor Bills (Approved Invoices)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {approvedBills.length > 0 ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-3 gap-4">
                            <div className="p-3 rounded-lg bg-purple-500/10 dark:bg-purple-500/20">
                              <div className="flex items-center gap-2">
                                <DollarSign className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Bills</p>
                              </div>
                              <p className="text-xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                                {formatCurrency(summary.totalBillsCost)}
                              </p>
                            </div>
                            <div className="p-3 rounded-lg bg-green-500/10 dark:bg-green-500/20">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Allocated</p>
                              </div>
                              <p className="text-xl font-bold text-green-600 dark:text-green-400 mt-1">
                                {formatCurrency(summary.allocatedBillsCost)}
                              </p>
                            </div>
                            <div className="p-3 rounded-lg bg-orange-500/10 dark:bg-orange-500/20">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Unallocated</p>
                              </div>
                              <p className="text-xl font-bold text-orange-600 dark:text-orange-400 mt-1">
                                {formatCurrency(summary.unallocatedBillsCost)}
                              </p>
                            </div>
                          </div>
                          
                          <div className="rounded-md border">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Vendor</TableHead>
                                  <TableHead>Invoice #</TableHead>
                                  <TableHead>Date</TableHead>
                                  <TableHead className="text-right">Total</TableHead>
                                  <TableHead className="text-right">Allocated</TableHead>
                                  <TableHead className="text-right">Unallocated</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {approvedBills.map((bill) => (
                                  <TableRow key={bill.id}>
                                    <TableCell>{bill.vendorName || "Unknown"}</TableCell>
                                    <TableCell>{bill.invoiceNumber || "-"}</TableCell>
                                    <TableCell>
                                      {bill.invoiceDate ? new Date(bill.invoiceDate).toLocaleDateString() : "-"}
                                    </TableCell>
                                    <TableCell className="text-right">{formatCurrency(bill.total)}</TableCell>
                                    <TableCell className="text-right text-green-600 dark:text-green-400">
                                      {formatCurrency(bill.allocatedAmount)}
                                    </TableCell>
                                    <TableCell className="text-right">
                                      {bill.unallocatedAmount > 0 ? (
                                        <span className="text-orange-600 dark:text-orange-400">
                                          {formatCurrency(bill.unallocatedAmount)}
                                        </span>
                                      ) : (
                                        <span className="text-muted-foreground">-</span>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-6 text-muted-foreground">
                          <DollarSign className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p>No approved vendor bills for this job yet</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm font-medium">Budget Summary</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Total Actual Cost</p>
                          <p className="text-2xl font-bold">{formatCurrency(summary.totalActual)}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Labor: {formatCurrency(summary.laborCostFromTimesheets)} | 
                            Bills: {formatCurrency(summary.totalBillsCost)}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Budget Remaining</p>
                          <p className={`text-2xl font-bold ${
                            summary.variance >= 0 ? "text-green-600" : "text-red-600"
                          }`}>
                            {formatCurrency(summary.variance)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
              )}
            </CollapsibleContent>
          </Collapsible>
        </>
      )}

      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Budget Item" : "Add Budget Item"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="scopeItem">Link to Scope Item (Optional)</Label>
              <Select 
                value={itemForm.scopeItemId ? String(itemForm.scopeItemId) : "none"}
                onValueChange={handleScopeItemSelect}
              >
                <SelectTrigger id="scopeItem" data-testid="select-scope-item">
                  <SelectValue placeholder="Select a scope item to link" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    <div className="flex items-center gap-2">
                      <Unlink className="h-4 w-4" />
                      No scope item link
                    </div>
                  </SelectItem>
                  {scopeItems.filter(s => !s.isDeleted).map(scopeItem => {
                    const isLinkedToOther = items.some(i => i.scopeItemId === scopeItem.id && i.id !== editingItem?.id);
                    return (
                      <SelectItem 
                        key={scopeItem.id} 
                        value={String(scopeItem.id)}
                        disabled={isLinkedToOther}
                      >
                        <div className="flex items-center gap-2">
                          {scopeItem.isFromAi ? (
                            <Sparkles className="h-4 w-4 text-purple-500" />
                          ) : (
                            <PenLine className="h-4 w-4" />
                          )}
                          <span className={isLinkedToOther ? "text-muted-foreground" : ""}>
                            {scopeItem.name}
                          </span>
                          {scopeItem.status === "validated" && (
                            <Badge variant="outline" className="text-xs ml-1">Validated</Badge>
                          )}
                          {isLinkedToOther && (
                            <Badge variant="secondary" className="text-xs ml-1">Already linked</Badge>
                          )}
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {itemForm.scopeItemId && (
                <p className="text-xs text-muted-foreground">
                  Quantity derived from scope item. You can override values below.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={itemForm.description}
                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                placeholder="e.g., Plasterboard supply"
                data-testid="input-item-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select 
                  value={itemForm.category} 
                  onValueChange={(v) => {
                    if (v === "labor") {
                      // Auto-select default labor rate or first active rate
                      const defaultRate = laborRates.find(r => r.isDefault && r.isActive) 
                        || laborRates.find(r => r.isActive);
                      if (defaultRate) {
                        setItemForm({ 
                          ...itemForm, 
                          category: v, 
                          laborRateId: defaultRate.id,
                          unitCost: defaultRate.hourlyRate || 0,
                          unit: "hours"
                        });
                      } else {
                        setItemForm({ ...itemForm, category: v, laborRateId: null, unit: "hours" });
                      }
                    } else {
                      setItemForm({ ...itemForm, category: v, laborRateId: null });
                    }
                  }}
                >
                  <SelectTrigger id="category" data-testid="select-item-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit">Unit</Label>
                <Select 
                  value={itemForm.unit} 
                  onValueChange={(v) => setItemForm({ ...itemForm, unit: v })}
                >
                  <SelectTrigger id="unit" data-testid="select-item-unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map(u => (
                      <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {itemForm.category === "labor" && laborRates.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="laborRate">Labor Rate</Label>
                <Select 
                  value={itemForm.laborRateId ? String(itemForm.laborRateId) : "none"}
                  onValueChange={handleLaborRateSelect}
                >
                  <SelectTrigger id="laborRate" data-testid="select-labor-rate">
                    <SelectValue placeholder="Select labor rate" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Manual entry</SelectItem>
                    {laborRates.filter(r => r.isActive).map(rate => (
                      <SelectItem key={rate.id} value={String(rate.id)}>
                        {rate.laborType} - {formatCurrency(rate.hourlyRate)}/hr
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Quantity Source</Label>
                <RadioGroup
                  value={itemForm.quantitySource}
                  onValueChange={(v) => setItemForm({ ...itemForm, quantitySource: v as "manual" | "formula" })}
                  className="flex gap-4"
                  data-testid="radio-quantity-source"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="manual" id="qty-manual" data-testid="radio-qty-manual" />
                    <Label htmlFor="qty-manual" className="text-sm font-normal cursor-pointer">Manual</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="formula" id="qty-formula" data-testid="radio-qty-formula" />
                    <Label htmlFor="qty-formula" className="text-sm font-normal cursor-pointer">Formula</Label>
                  </div>
                </RadioGroup>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    type="number"
                    step="0.01"
                    value={itemForm.quantity}
                    onChange={(e) => setItemForm({ ...itemForm, quantity: parseFloat(e.target.value) || 0 })}
                    disabled={itemForm.quantitySource === "formula"}
                    data-testid="input-item-quantity"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unitCost">Unit Cost ($)</Label>
                  <Input
                    id="unitCost"
                    type="number"
                    step="0.01"
                    value={itemForm.unitCost}
                    onChange={(e) => setItemForm({ ...itemForm, unitCost: parseFloat(e.target.value) || 0 })}
                    data-testid="input-item-unit-cost"
                  />
                </div>
              </div>

              {itemForm.quantitySource === "formula" && (
                <div className="space-y-2">
                  <Label htmlFor="quantityFormula" className="flex items-center gap-1">
                    <FunctionSquare className="h-3 w-3" />
                    Quantity Formula
                  </Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id="quantityFormula"
                      value={itemForm.quantityFormula}
                      onChange={(e) => setItemForm({ ...itemForm, quantityFormula: e.target.value })}
                      placeholder="e.g., {Living Room} or {Total Area} * 1.1"
                      className="font-mono text-sm"
                      data-testid="input-item-qty-formula"
                    />
                    <ParameterPicker
                      jobId={numericJobId}
                      onSelect={(ref) => setItemForm({ ...itemForm, quantityFormula: itemForm.quantityFormula + ref })}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">Use {"{Reference}"} syntax to link to measurements or variables</p>
                </div>
              )}
            </div>

            <div className="space-y-3 border-t pt-3">
              <Label className="text-sm font-medium flex items-center gap-1">
                <FunctionSquare className="h-3 w-3" />
                Optional Formula Fields
              </Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="unitCostFormula" className="text-xs">Unit Cost Formula</Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id="unitCostFormula"
                      value={itemForm.unitCostFormula}
                      onChange={(e) => setItemForm({ ...itemForm, unitCostFormula: e.target.value })}
                      placeholder="e.g., {Base Rate}"
                      className="font-mono text-sm h-8"
                      data-testid="input-item-cost-formula"
                    />
                    <ParameterPicker
                      jobId={numericJobId}
                      onSelect={(ref) => setItemForm({ ...itemForm, unitCostFormula: itemForm.unitCostFormula + ref })}
                      triggerClassName="h-8 w-8"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unitPriceFormula" className="text-xs">Unit Price Formula</Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id="unitPriceFormula"
                      value={itemForm.unitPriceFormula}
                      onChange={(e) => setItemForm({ ...itemForm, unitPriceFormula: e.target.value })}
                      placeholder="e.g., {Cost} * 1.3"
                      className="font-mono text-sm h-8"
                      data-testid="input-item-price-formula"
                    />
                    <ParameterPicker
                      jobId={numericJobId}
                      onSelect={(ref) => setItemForm({ ...itemForm, unitPriceFormula: itemForm.unitPriceFormula + ref })}
                      triggerClassName="h-8 w-8"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="itemMargin">Margin % (leave empty to use budget default: {budgetMarginPercent}%)</Label>
              <Input
                id="itemMargin"
                type="number"
                step="1"
                min="0"
                max="99"
                value={itemForm.marginPercent ?? ""}
                onChange={(e) => setItemForm({ ...itemForm, marginPercent: e.target.value === "" ? null : parseFloat(e.target.value) })}
                placeholder={`${budgetMarginPercent}`}
                data-testid="input-item-margin"
              />
            </div>

            <div className="pt-3 border-t space-y-2 bg-muted/50 rounded-lg p-3">
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <div className="text-muted-foreground">Unit Price:</div>
                <div className="font-medium text-right" data-testid="text-calculated-unit-price">{formatCurrency(formCalculations.unitPrice)}</div>
                <div className="text-muted-foreground">Extended Cost:</div>
                <div className="font-medium text-right" data-testid="text-calculated-ext-cost">{formatCurrency(formCalculations.extendedCost)}</div>
                <div className="text-muted-foreground">Extended Price:</div>
                <div className="font-medium text-right text-green-600 dark:text-green-400" data-testid="text-calculated-ext-price">{formatCurrency(formCalculations.extendedPrice)}</div>
                <div className="text-muted-foreground">Profit:</div>
                <div className={`font-medium text-right ${formCalculations.profit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`} data-testid="text-calculated-profit">
                  {formatCurrency(formCalculations.profit)}
                </div>
                <div className="text-muted-foreground">Effective Margin:</div>
                <div className="font-medium text-right" data-testid="text-effective-margin">{formCalculations.effectiveMargin.toFixed(1)}%</div>
              </div>
            </div>

            {!editingItem && (
              <div className="flex items-center gap-2 pt-2">
                <Checkbox
                  id="saveToMasterCatalog"
                  checked={saveToMasterCatalog}
                  onCheckedChange={(checked) => setSaveToMasterCatalog(checked === true)}
                  data-testid="checkbox-save-to-catalog"
                />
                <Label htmlFor="saveToMasterCatalog" className="text-sm cursor-pointer">
                  Also save to master catalog for future use
                </Label>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setItemDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleSaveItem}
              disabled={!itemForm.description || addItemMutation.isPending || updateItemMutation.isPending}
              data-testid="button-save-item"
            >
              {(addItemMutation.isPending || updateItemMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingItem ? "Save Changes" : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linkMeasurementOpen} onOpenChange={setLinkMeasurementOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link to Takeoff Measurement</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {measurements.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No takeoff measurements found for this job
              </p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-auto">
                {measurements.map(m => (
                  <Card 
                    key={m.id} 
                    className="cursor-pointer hover-elevate"
                    onClick={() => applyMeasurementLink(m)}
                  >
                    <CardContent className="p-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium">{m.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {m.measurementType}: {m.value} {m.unit}
                        </p>
                      </div>
                      <Badge variant="outline">{m.measurementType}</Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={catalogDialogOpen} onOpenChange={(open) => {
        setCatalogDialogOpen(open);
        if (!open) setCatalogSearch("");
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add from Materials Catalog</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search catalog items..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="pl-10"
                data-testid="input-catalog-search"
              />
            </div>
            {filteredCatalogItems.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                {catalogItems.length === 0 
                  ? "No items in the materials catalog yet" 
                  : "No matching items found"}
              </p>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-auto">
                {filteredCatalogItems.map(item => (
                  <Card 
                    key={item.id} 
                    className="cursor-pointer hover-elevate"
                    onClick={() => handleAddFromCatalog(item)}
                    data-testid={`catalog-item-${item.id}`}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{item.name}</p>
                          {item.description && (
                            <p className="text-sm text-muted-foreground truncate">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge variant="secondary" className="text-xs">
                            {item.category || "Other"}
                          </Badge>
                          <span className="text-sm font-medium">
                            {formatCurrency(item.unitCost || 0)}/{item.unit || "ea"}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatalogDialogOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selectedItemIds.size > 0 && (
        <div 
          className="fixed bottom-0 left-0 right-0 bg-background border-t shadow-lg z-50 p-4"
          data-testid="floating-action-bar"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <Badge variant="secondary" className="text-sm py-1 px-3" data-testid="badge-selected-count">
                {selectedItemIds.size} item{selectedItemIds.size !== 1 ? "s" : ""} selected
              </Badge>
              <div className="text-sm text-muted-foreground">
                Total: <span className="font-medium text-foreground" data-testid="text-selected-total">{formatCurrency(selectedItemsTotal.totalPrice)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={clearSelection}
                data-testid="button-clear-selection"
              >
                <X className="h-4 w-4 mr-2" />
                Clear Selection
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" data-testid="button-create-document">
                    <FileText className="h-4 w-4 mr-2" />
                    Create Document
                    <ChevronDown className="h-4 w-4 ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel className="text-xs text-blue-500 uppercase tracking-wider">
                    Customer Order
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    onClick={() => handleCreateDocument("quote")}
                    data-testid="menu-item-quote"
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    Quote
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => handleCreateDocument("change_order")}
                    data-testid="menu-item-change-order"
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    Change Order
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-orange-500 uppercase tracking-wider">
                    Customer Invoice
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    onClick={() => handleCreateDocument("invoice")}
                    data-testid="menu-item-invoice"
                  >
                    <Receipt className="h-4 w-4 mr-2" />
                    Invoice
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => handleCreateDocument("deposit")}
                    data-testid="menu-item-deposit"
                  >
                    <Receipt className="h-4 w-4 mr-2" />
                    Deposit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-amber-500 uppercase tracking-wider">
                    Vendor Order
                  </DropdownMenuLabel>
                  <DropdownMenuItem 
                    onClick={() => handleCreateDocument("purchase_order")}
                    data-testid="menu-item-purchase-order"
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Purchase Order
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => handleCreateDocument("work_order")}
                    data-testid="menu-item-work-order"
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Work Order
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={importScopeDialogOpen} onOpenChange={setImportScopeDialogOpen}>
        <AlertDialogContent data-testid="dialog-import-scope">
          <AlertDialogHeader>
            <AlertDialogTitle>Import Scope Items to Budget</AlertDialogTitle>
            <AlertDialogDescription>
              This will create budget items from {importableScopeItems.length} validated scope item{importableScopeItems.length !== 1 ? "s" : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          {importableScopeItems.length > 0 && (
            <div className="max-h-60 overflow-y-auto border rounded-md p-2">
              <div className="space-y-2">
                {importableScopeItems.map(scopeItem => (
                  <div key={scopeItem.id} className="flex items-center gap-2 text-sm py-1">
                    {scopeItem.isFromAi ? (
                      <Sparkles className="h-4 w-4 text-purple-500 shrink-0" />
                    ) : (
                      <PenLine className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                    <span className="flex-1 truncate">{scopeItem.name}</span>
                    <Badge variant="outline" className="text-xs shrink-0">
                      {scopeItem.finalQuantity ?? scopeItem.validatedQuantity ?? scopeItem.aiQuantity ?? 0} {scopeItem.unit}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-import">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => importScopeItemsMutation.mutate()}
              disabled={importScopeItemsMutation.isPending || importableScopeItems.length === 0}
              data-testid="button-confirm-import"
            >
              {importScopeItemsMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Import {importableScopeItems.length} Item{importableScopeItems.length !== 1 ? "s" : ""}
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CreateDocumentFromBudgetDialog
        open={createDocumentDialogOpen}
        onOpenChange={setCreateDocumentDialogOpen}
        documentType={selectedDocumentType}
        jobId={numericJobId}
        jobName={job.name}
        customerName={job.customerName || ""}
        customerEmail={job.customerEmail || ""}
        customerAddress={job.address || ""}
        selectedItems={selectedItems}
        budgetMarginPercent={budgetMarginPercent}
        onSuccess={clearSelection}
      />
    </div>
  );
}
