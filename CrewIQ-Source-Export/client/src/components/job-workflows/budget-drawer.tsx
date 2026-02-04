import { useState, useMemo } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  X, 
  DollarSign, 
  Lock, 
  Unlock, 
  Plus, 
  Pencil, 
  Trash2, 
  Link2, 
  TrendingUp, 
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Loader2
} from "lucide-react";
import type { Budget, BudgetItem, TakeoffMeasurement } from "@shared/schema";

interface BudgetDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobName: string;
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

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(value);
}

export function BudgetDrawer({ open, onOpenChange, jobId, jobName }: BudgetDrawerProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("summary");
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);
  const [linkMeasurementOpen, setLinkMeasurementOpen] = useState(false);
  const [selectedItemForLink, setSelectedItemForLink] = useState<BudgetItem | null>(null);

  const [itemForm, setItemForm] = useState({
    description: "",
    category: "materials",
    quantity: 1,
    unit: "each",
    unitCost: 0,
    plannedRevenue: 0,
    notes: "",
  });

  const { data: budgets = [], isLoading: budgetsLoading } = useQuery<Budget[]>({
    queryKey: ["/api/jobs", jobId, "budgets"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/budgets`);
      if (!res.ok) throw new Error("Failed to fetch budgets");
      return res.json();
    },
    enabled: open,
  });

  const budget = budgets[0];

  const { data: budgetWithItems, isLoading: itemsLoading } = useQuery<BudgetWithItems>({
    queryKey: ["/api/budgets", budget?.id],
    queryFn: async () => {
      const res = await fetch(`/api/budgets/${budget!.id}`);
      if (!res.ok) throw new Error("Failed to fetch budget items");
      return res.json();
    },
    enabled: open && !!budget?.id,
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
    enabled: open && linkMeasurementOpen,
  });

  const createBudgetMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/jobs/${encodeURIComponent(jobId)}/budgets`, { status: "draft" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "budgets"] });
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
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "budgets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budgets", budget?.id] });
      toast({ title: "Budget locked", description: "Budget is now locked and cannot be modified." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to lock budget", variant: "destructive" });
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

  const resetItemForm = () => {
    setItemForm({
      description: "",
      category: "materials",
      quantity: 1,
      unit: "each",
      unitCost: 0,
      plannedRevenue: 0,
      notes: "",
    });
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
    });
    setItemDialogOpen(true);
  };

  const handleSaveItem = () => {
    const plannedCost = itemForm.quantity * itemForm.unitCost;
    const data = {
      description: itemForm.description,
      category: itemForm.category,
      quantity: itemForm.quantity,
      unit: itemForm.unit,
      unitCost: itemForm.unitCost,
      plannedCost,
      plannedRevenue: itemForm.plannedRevenue,
      notes: itemForm.notes,
      quantitySource: "manual" as const,
    };

    if (editingItem) {
      updateItemMutation.mutate({ id: editingItem.id, data });
    } else {
      addItemMutation.mutate(data);
    }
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
    const plannedCost = Number.isFinite(quantity * unitCost) ? quantity * unitCost : 0;
    
    updateItemMutation.mutate({
      id: selectedItemForLink.id,
      data: {
        takeoffMeasurementId: measurement.id,
        quantity,
        unit,
        quantitySource: "takeoff",
        plannedCost,
      },
    });
    
    setLinkMeasurementOpen(false);
    setSelectedItemForLink(null);
  };

  const items = budgetWithItems?.items || [];
  
  const summary = useMemo(() => {
    const totalPlanned = items.reduce((sum, i) => sum + (i.plannedCost || 0), 0);
    const totalActual = items.reduce((sum, i) => sum + (i.actualCost || 0), 0);
    const totalRevenue = items.reduce((sum, i) => sum + (i.plannedRevenue || 0), 0);
    const variance = totalPlanned - totalActual;
    const marginPercent = totalRevenue > 0 ? ((totalRevenue - totalPlanned) / totalRevenue) * 100 : 0;
    
    const byCategory = CATEGORIES.map(cat => ({
      category: cat.label,
      planned: items.filter(i => i.category === cat.value).reduce((sum, i) => sum + (i.plannedCost || 0), 0),
      actual: items.filter(i => i.category === cat.value).reduce((sum, i) => sum + (i.actualCost || 0), 0),
    }));

    return { totalPlanned, totalActual, totalRevenue, variance, marginPercent, byCategory };
  }, [items]);

  const isLocked = budget?.status === "locked";
  const isLoading = budgetsLoading || itemsLoading;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-3xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <DollarSign className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle data-testid="drawer-title-budget">Job Budget</SheetTitle>
                <SheetDescription className="mt-0.5">{jobName}</SheetDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {budget && (
                <Badge 
                  variant={isLocked ? "default" : "secondary"}
                  data-testid="badge-budget-status"
                >
                  {isLocked ? <Lock className="h-3 w-3 mr-1" /> : <Unlock className="h-3 w-3 mr-1" />}
                  {isLocked ? "Locked" : "Draft"}
                </Badge>
              )}
              <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} data-testid="button-close-drawer">
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </SheetHeader>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : !budget ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <DollarSign className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No Budget Created</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
              Create a budget to track costs, revenue, and profitability for this job.
            </p>
            <Button 
              onClick={() => createBudgetMutation.mutate()} 
              disabled={createBudgetMutation.isPending}
              data-testid="button-create-budget"
            >
              {createBudgetMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Create Budget
            </Button>
          </div>
        ) : (
          <>
            <div className="px-6 py-4 border-b bg-muted/30">
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Planned Cost</p>
                  <p className="text-lg font-semibold" data-testid="text-planned-cost">
                    {formatCurrency(summary.totalPlanned)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Actual Cost</p>
                  <p className="text-lg font-semibold" data-testid="text-actual-cost">
                    {formatCurrency(summary.totalActual)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Variance</p>
                  <p className={`text-lg font-semibold flex items-center gap-1 ${
                    summary.variance >= 0 ? "text-green-600" : "text-red-600"
                  }`} data-testid="text-variance">
                    {summary.variance >= 0 ? (
                      <TrendingDown className="h-4 w-4" />
                    ) : (
                      <TrendingUp className="h-4 w-4" />
                    )}
                    {formatCurrency(Math.abs(summary.variance))}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Margin</p>
                  <p className="text-lg font-semibold" data-testid="text-margin">
                    {summary.marginPercent.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
              <div className="px-6 pt-4">
                <TabsList>
                  <TabsTrigger value="summary" data-testid="tab-summary">Summary</TabsTrigger>
                  <TabsTrigger value="items" data-testid="tab-items">Line Items</TabsTrigger>
                  <TabsTrigger value="actuals" data-testid="tab-actuals">Actuals</TabsTrigger>
                </TabsList>
              </div>

              <ScrollArea className="flex-1">
                <TabsContent value="summary" className="m-0 p-6">
                  <div className="space-y-6">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Cost by Category</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {summary.byCategory.filter(c => c.planned > 0 || c.actual > 0).map(cat => {
                            const variance = cat.planned - cat.actual;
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
                            </>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="items" className="m-0 p-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium">Budget Line Items</h3>
                      {!isLocked && (
                        <Button onClick={openAddDialog} data-testid="button-add-budget-item">
                          <Plus className="h-4 w-4 mr-2" />
                          Add Item
                        </Button>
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
                      <Card>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Description</TableHead>
                              <TableHead>Category</TableHead>
                              <TableHead className="text-right">Qty</TableHead>
                              <TableHead className="text-right">Unit Cost</TableHead>
                              <TableHead className="text-right">Planned</TableHead>
                              <TableHead className="text-right">Actual</TableHead>
                              <TableHead className="text-right">Variance</TableHead>
                              <TableHead className="w-[100px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {items.map((item) => {
                              const variance = (item.plannedCost || 0) - (item.actualCost || 0);
                              return (
                                <TableRow key={item.id} data-testid={`row-budget-item-${item.id}`}>
                                  <TableCell>
                                    <div className="flex items-center gap-2">
                                      <span>{item.description}</span>
                                      {item.takeoffMeasurementId && (
                                        <Badge variant="outline" className="text-xs">
                                          <Link2 className="h-3 w-3 mr-1" />
                                          Linked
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
                                    {item.quantity} {item.unit}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {formatCurrency(item.unitCost)}
                                  </TableCell>
                                  <TableCell className="text-right font-medium">
                                    {formatCurrency(item.plannedCost)}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {formatCurrency(item.actualCost)}
                                  </TableCell>
                                  <TableCell className={`text-right ${
                                    variance >= 0 ? "text-green-600" : "text-red-600"
                                  }`}>
                                    {variance >= 0 ? "+" : ""}{formatCurrency(variance)}
                                  </TableCell>
                                  <TableCell>
                                    {!isLocked && (
                                      <div className="flex items-center gap-1">
                                        <Button 
                                          variant="ghost" 
                                          size="icon"
                                          onClick={() => handleLinkMeasurement(item)}
                                          data-testid={`button-link-${item.id}`}
                                        >
                                          <Link2 className="h-4 w-4" />
                                        </Button>
                                        <Button 
                                          variant="ghost" 
                                          size="icon"
                                          onClick={() => openEditDialog(item)}
                                          data-testid={`button-edit-${item.id}`}
                                        >
                                          <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button 
                                          variant="ghost" 
                                          size="icon"
                                          onClick={() => deleteItemMutation.mutate(item.id)}
                                          data-testid={`button-delete-${item.id}`}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    )}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </Card>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="actuals" className="m-0 p-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm font-medium">Actual Costs</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        Actual costs are synced from approved vendor bills and timesheet entries.
                        Manual updates can be made to individual line items.
                      </p>
                      <div className="mt-4 pt-4 border-t">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm text-muted-foreground">Total Actual Cost</p>
                            <p className="text-2xl font-bold">{formatCurrency(summary.totalActual)}</p>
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
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </ScrollArea>
            </Tabs>
          </>
        )}

        <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingItem ? "Edit Budget Item" : "Add Budget Item"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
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
                    onValueChange={(v) => setItemForm({ ...itemForm, category: v })}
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
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="quantity">Quantity</Label>
                  <Input
                    id="quantity"
                    type="number"
                    value={itemForm.quantity}
                    onChange={(e) => setItemForm({ ...itemForm, quantity: parseFloat(e.target.value) || 0 })}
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
              <div className="pt-2 border-t">
                <p className="text-sm text-muted-foreground mb-1">Planned Cost</p>
                <p className="text-xl font-semibold" data-testid="text-calculated-cost">
                  {formatCurrency(itemForm.quantity * itemForm.unitCost)}
                </p>
              </div>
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
      </SheetContent>
    </Sheet>
  );
}
