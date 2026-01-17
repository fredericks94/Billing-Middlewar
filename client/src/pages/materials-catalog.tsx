import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { 
  Loader2, Search, TrendingUp, Upload, Package, X, Save, Plus, Trash2, 
  ChevronDown, ChevronRight, Pencil, DollarSign
} from "lucide-react";
import type { MaterialCatalogItem } from "@shared/schema";

export default function MaterialsCatalogPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [supplierFilter, setSupplierFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [adjustPricesOpen, setAdjustPricesOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [editMaterial, setEditMaterial] = useState<MaterialCatalogItem | null>(null);
  const [adjustCategory, setAdjustCategory] = useState<string>("all");
  const [adjustMarkupPct, setAdjustMarkupPct] = useState<string>("0");
  const [adjustReason, setAdjustReason] = useState("");
  const [csvData, setCsvData] = useState("");
  const [editMarkupPct, setEditMarkupPct] = useState<string>("0");
  const [editUnitCost, setEditUnitCost] = useState<string>("0");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [expandedSuppliers, setExpandedSuppliers] = useState<Set<string>>(new Set(["all"]));
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkMarkupPct, setBulkMarkupPct] = useState<string>("");
  const [bulkUnitCostChange, setBulkUnitCostChange] = useState<string>("");
  const [bulkCostChangeType, setBulkCostChangeType] = useState<"percent" | "fixed">("percent");
  
  const [newItem, setNewItem] = useState({
    name: "",
    description: "",
    category: "",
    unit: "Each",
    unitCost: "",
    priceMarkupPct: "",
    supplier: "",
    supplierCode: "",
  });

  const { data: materials = [], isLoading } = useQuery<MaterialCatalogItem[]>({
    queryKey: ["/api/materials", categoryFilter !== "all" ? categoryFilter : null, searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (categoryFilter && categoryFilter !== "all") {
        params.append("category", categoryFilter);
      }
      if (searchTerm) {
        params.append("search", searchTerm);
      }
      const response = await fetch(`/api/materials?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch materials");
      return response.json();
    },
  });

  const categories = useMemo(() => {
    const uniqueCategories = new Set(materials.map(m => m.category).filter(Boolean));
    return Array.from(uniqueCategories).sort();
  }, [materials]);

  const suppliers = useMemo(() => {
    const uniqueSuppliers = new Set(materials.map(m => m.supplier || "Uncategorized").filter(Boolean));
    return Array.from(uniqueSuppliers).sort();
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    let filtered = materials;
    if (supplierFilter !== "all") {
      filtered = filtered.filter(m => (m.supplier || "Uncategorized") === supplierFilter);
    }
    if (statusFilter !== "all") {
      const isActive = statusFilter === "active";
      filtered = filtered.filter(m => m.isActive === isActive);
    }
    return filtered;
  }, [materials, supplierFilter, statusFilter]);

  const materialsBySupplier = useMemo(() => {
    const grouped: Record<string, MaterialCatalogItem[]> = {};
    filteredMaterials.forEach(m => {
      const supplier = m.supplier || "Uncategorized";
      if (!grouped[supplier]) grouped[supplier] = [];
      grouped[supplier].push(m);
    });
    return grouped;
  }, [filteredMaterials]);

  const affectedItemsCount = useMemo(() => {
    if (adjustCategory === "all") {
      return materials.length;
    }
    return materials.filter(m => m.category === adjustCategory).length;
  }, [materials, adjustCategory]);

  const toggleSupplierExpanded = (supplier: string) => {
    const newSet = new Set(expandedSuppliers);
    if (newSet.has(supplier)) {
      newSet.delete(supplier);
    } else {
      newSet.add(supplier);
    }
    setExpandedSuppliers(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredMaterials.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredMaterials.map(m => m.id)));
    }
  };

  const toggleSelectItem = (id: number) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const toggleSelectSupplier = (supplier: string) => {
    const supplierItems = materialsBySupplier[supplier] || [];
    const supplierIds = supplierItems.map(m => m.id);
    const allSelected = supplierIds.every(id => selectedIds.has(id));
    
    const newSet = new Set(selectedIds);
    if (allSelected) {
      supplierIds.forEach(id => newSet.delete(id));
    } else {
      supplierIds.forEach(id => newSet.add(id));
    }
    setSelectedIds(newSet);
  };

  const bulkUpdateMutation = useMutation({
    mutationFn: async (data: { category: string | null; markupPct: number; reason?: string }) => {
      const response = await apiRequest("POST", "/api/materials/bulk-price-update", data);
      return response.json();
    },
    onSuccess: (data: { itemsAffected: number }) => {
      toast({
        title: "Prices Updated",
        description: `Successfully updated markup for ${data.itemsAffected} items.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      setAdjustPricesOpen(false);
      setAdjustMarkupPct("0");
      setAdjustReason("");
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: error instanceof Error ? error.message : "Failed to update prices",
        variant: "destructive",
      });
    },
  });

  const bulkEditMutation = useMutation({
    mutationFn: async (data: { ids: number[]; markupPct?: number; unitCostChange?: number; costChangeType?: string }) => {
      const response = await apiRequest("POST", "/api/materials/bulk-edit", data);
      return response.json();
    },
    onSuccess: (data: { itemsAffected: number }) => {
      toast({
        title: "Items Updated",
        description: `Successfully updated ${data.itemsAffected} items.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      setBulkEditOpen(false);
      setSelectedIds(new Set());
      setBulkMarkupPct("");
      setBulkUnitCostChange("");
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: error instanceof Error ? error.message : "Failed to update items",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const response = await apiRequest("POST", "/api/materials/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data: { deleted: number }) => {
      toast({
        title: "Items Deleted",
        description: `Successfully deleted ${data.deleted} items.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      setSelectedIds(new Set());
    },
    onError: (error) => {
      toast({
        title: "Delete Failed",
        description: error instanceof Error ? error.message : "Failed to delete items",
        variant: "destructive",
      });
    },
  });

  const updateMaterialMutation = useMutation({
    mutationFn: async (data: { id: number; priceMarkupPct?: number; unitCost?: number; isActive?: boolean }) => {
      const response = await apiRequest("PATCH", `/api/materials/${data.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Material Updated",
        description: "Successfully updated material.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      setEditMaterial(null);
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: error instanceof Error ? error.message : "Failed to update material",
        variant: "destructive",
      });
    },
  });

  const deleteMaterialMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/materials/${id}`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Material Deleted",
        description: "Successfully deleted material.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      setEditMaterial(null);
    },
    onError: (error) => {
      toast({
        title: "Delete Failed",
        description: error instanceof Error ? error.message : "Failed to delete material",
        variant: "destructive",
      });
    },
  });

  const createMaterialMutation = useMutation({
    mutationFn: async (data: typeof newItem) => {
      const response = await apiRequest("POST", "/api/materials", {
        name: data.name,
        description: data.description || undefined,
        category: data.category || undefined,
        unit: data.unit || "Each",
        unitCost: parseFloat(data.unitCost) || 0,
        priceMarkupPct: parseFloat(data.priceMarkupPct) || 0,
        supplier: data.supplier || undefined,
        supplierCode: data.supplierCode || undefined,
        isActive: true,
        source: "manual",
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Material Added",
        description: "Successfully added new material.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      setAddItemOpen(false);
      setNewItem({
        name: "",
        description: "",
        category: "",
        unit: "Each",
        unitCost: "",
        priceMarkupPct: "",
        supplier: "",
        supplierCode: "",
      });
    },
    onError: (error) => {
      toast({
        title: "Add Failed",
        description: error instanceof Error ? error.message : "Failed to add material",
        variant: "destructive",
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: async (items: Array<{ name: string; description?: string; category?: string; unit?: string; unitCost?: number; supplier?: string }>) => {
      const response = await apiRequest("POST", "/api/materials/import", { items });
      return response.json();
    },
    onSuccess: (data: { imported: number }) => {
      toast({
        title: "Import Successful",
        description: `Successfully imported ${data.imported} materials.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/materials"] });
      setImportDialogOpen(false);
      setCsvData("");
    },
    onError: (error) => {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Failed to import materials",
        variant: "destructive",
      });
    },
  });

  const handleBulkUpdate = () => {
    const markupPct = parseFloat(adjustMarkupPct);
    if (isNaN(markupPct)) {
      toast({
        title: "Invalid Input",
        description: "Please enter a valid markup percentage.",
        variant: "destructive",
      });
      return;
    }
    bulkUpdateMutation.mutate({
      category: adjustCategory === "all" ? null : adjustCategory,
      markupPct,
      reason: adjustReason || undefined,
    });
  };

  const handleBulkEdit = () => {
    const markupPct = bulkMarkupPct.trim() !== "" ? parseFloat(bulkMarkupPct) : undefined;
    const unitCostChange = bulkUnitCostChange.trim() !== "" ? parseFloat(bulkUnitCostChange) : undefined;
    
    // Validate that at least one field has a valid number
    const hasValidMarkup = markupPct !== undefined && !isNaN(markupPct);
    const hasValidCost = unitCostChange !== undefined && !isNaN(unitCostChange);
    
    if (!hasValidMarkup && !hasValidCost) {
      toast({
        title: "No Changes",
        description: "Please enter a valid markup percentage or cost change.",
        variant: "destructive",
      });
      return;
    }
    
    bulkEditMutation.mutate({
      ids: Array.from(selectedIds),
      markupPct: hasValidMarkup ? markupPct : undefined,
      unitCostChange: hasValidCost ? unitCostChange : undefined,
      costChangeType: bulkCostChangeType,
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} items?`)) return;
    bulkDeleteMutation.mutate(Array.from(selectedIds));
  };

  const handleImportCSV = () => {
    if (!csvData.trim()) {
      toast({
        title: "No Data",
        description: "Please paste CSV data to import.",
        variant: "destructive",
      });
      return;
    }
    const lines = csvData.trim().split("\n");
    if (lines.length < 2) {
      toast({
        title: "Invalid CSV",
        description: "CSV must have at least a header row and one data row.",
        variant: "destructive",
      });
      return;
    }
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
    const items = lines.slice(1).map(line => {
      const values = line.split(",").map(v => v.trim());
      const item: any = {};
      headers.forEach((header, index) => {
        if (header === "name") item.name = values[index];
        else if (header === "description") item.description = values[index];
        else if (header === "category") item.category = values[index];
        else if (header === "unit") item.unit = values[index];
        else if (header === "supplier") item.supplier = values[index];
        else if (header === "unitcost" || header === "unit_cost" || header === "cost") {
          item.unitCost = parseFloat(values[index]) || 0;
        }
      });
      return item;
    }).filter(item => item.name);
    if (items.length === 0) {
      toast({
        title: "No Valid Items",
        description: "Could not parse any valid items from the CSV. Ensure 'name' column exists.",
        variant: "destructive",
      });
      return;
    }
    importMutation.mutate(items);
  };

  const handleUpdateMaterial = () => {
    if (!editMaterial) return;
    const markupPct = parseFloat(editMarkupPct);
    const unitCost = parseFloat(editUnitCost);
    if (isNaN(markupPct) || isNaN(unitCost)) {
      toast({
        title: "Invalid Input",
        description: "Please enter valid numbers.",
        variant: "destructive",
      });
      return;
    }
    updateMaterialMutation.mutate({ id: editMaterial.id, priceMarkupPct: markupPct, unitCost });
  };

  const handleToggleActive = (material: MaterialCatalogItem) => {
    updateMaterialMutation.mutate({ id: material.id, isActive: !material.isActive });
  };

  const calculateSellPrice = (unitCost: number | null, markupPct: number | null) => {
    const cost = unitCost || 0;
    const markup = markupPct || 0;
    return cost * (1 + markup / 100);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(amount);
  };

  if (isLoading) {
    return (
      <div className="jt-page">
        <div className="jt-loading h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div className="flex items-center gap-3">
          <Package className="h-5 w-5 text-muted-foreground" />
          <div>
            <h1 className="jt-page-title" data-testid="page-title">Material Catalog</h1>
            <p className="text-xs text-muted-foreground">
              {filteredMaterials.length} items
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" data-testid="button-import-csv">
                <Upload className="h-4 w-4 mr-1.5" />
                Upload CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Import Materials from CSV</DialogTitle>
                <DialogDescription>
                  Paste CSV data with columns: name, description, category, unit, unitCost, supplier
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="csv-data">CSV Data</Label>
                  <textarea
                    id="csv-data"
                    className="w-full h-48 p-3 text-sm border rounded-md bg-background font-mono"
                    placeholder="name,description,category,unit,unitCost,supplier&#10;Plasterboard 10mm,Standard 10mm,Plasterboard,Each,12.50,CSR&#10;..."
                    value={csvData}
                    onChange={(e) => setCsvData(e.target.value)}
                    data-testid="input-csv-data"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setImportDialogOpen(false)} data-testid="button-cancel-import">
                  Cancel
                </Button>
                <Button onClick={handleImportCSV} disabled={importMutation.isPending} data-testid="button-confirm-import">
                  {importMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4 mr-2" />
                  )}
                  Import
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={addItemOpen} onOpenChange={setAddItemOpen}>
            <DialogTrigger asChild>
              <Button size="sm" data-testid="button-add-item">
                <Plus className="h-4 w-4 mr-1.5" />
                Add Item
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add Material</DialogTitle>
                <DialogDescription>
                  Add a new material to the catalog
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="new-name">Name *</Label>
                  <Input
                    id="new-name"
                    value={newItem.name}
                    onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    placeholder="e.g., Gyprock Base Coat 60 20kg bag"
                    data-testid="input-new-name"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="new-supplier">Supplier</Label>
                    <Input
                      id="new-supplier"
                      value={newItem.supplier}
                      onChange={(e) => setNewItem({ ...newItem, supplier: e.target.value })}
                      placeholder="e.g., CSR"
                      data-testid="input-new-supplier"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-category">Category</Label>
                    <Input
                      id="new-category"
                      value={newItem.category}
                      onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                      placeholder="e.g., Materials"
                      data-testid="input-new-category"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="new-unit">Unit</Label>
                    <Select value={newItem.unit} onValueChange={(v) => setNewItem({ ...newItem, unit: v })}>
                      <SelectTrigger data-testid="select-new-unit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Each">Each</SelectItem>
                        <SelectItem value="m2">m2</SelectItem>
                        <SelectItem value="LM">LM</SelectItem>
                        <SelectItem value="kg">kg</SelectItem>
                        <SelectItem value="L">L</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-cost">Unit Cost</Label>
                    <Input
                      id="new-cost"
                      type="number"
                      step="0.01"
                      value={newItem.unitCost}
                      onChange={(e) => setNewItem({ ...newItem, unitCost: e.target.value })}
                      placeholder="0.00"
                      data-testid="input-new-cost"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-markup">Markup %</Label>
                    <Input
                      id="new-markup"
                      type="number"
                      step="0.1"
                      value={newItem.priceMarkupPct}
                      onChange={(e) => setNewItem({ ...newItem, priceMarkupPct: e.target.value })}
                      placeholder="0"
                      data-testid="input-new-markup"
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddItemOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={() => createMaterialMutation.mutate(newItem)} disabled={createMaterialMutation.isPending || !newItem.name}>
                  {createMaterialMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4 mr-2" />
                  )}
                  Add Item
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="jt-toolbar flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 h-9"
            data-testid="input-search-materials"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[150px] h-9" data-testid="select-category-filter">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat!}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={supplierFilter} onValueChange={setSupplierFilter}>
          <SelectTrigger className="w-[150px] h-9" data-testid="select-supplier-filter">
            <SelectValue placeholder="All Suppliers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Suppliers</SelectItem>
            {suppliers.map((sup) => (
              <SelectItem key={sup} value={sup}>{sup}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[120px] h-9" data-testid="select-status-filter">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{filteredMaterials.length} items</span>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 border-b">
          <span className="text-sm font-medium">{selectedIds.size} selected</span>
          <Button variant="outline" size="sm" onClick={() => setBulkEditOpen(true)} data-testid="button-bulk-edit">
            <Pencil className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>
          <Button variant="outline" size="sm" onClick={handleBulkDelete} data-testid="button-bulk-delete">
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Delete
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
            Clear
          </Button>
        </div>
      )}

      <div className="jt-page-content">
        <div className="overflow-x-auto">
          <table className="jt-table jt-table-compact">
            <thead>
              <tr>
                <th className="w-10">
                  <Checkbox
                    checked={selectedIds.size === filteredMaterials.length && filteredMaterials.length > 0}
                    onCheckedChange={toggleSelectAll}
                    data-testid="checkbox-select-all"
                  />
                </th>
                <th>Name</th>
                <th>Category</th>
                <th>Unit</th>
                <th className="text-right">Unit Cost</th>
                <th className="text-right">Unit Price</th>
                <th className="text-center">Formula</th>
                <th>Cost Type</th>
                <th className="text-center">Active</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(materialsBySupplier).length === 0 ? (
                <tr>
                  <td colSpan={10}>
                    <div className="jt-empty">
                      <Package className="jt-empty-icon" />
                      <p className="jt-empty-title">No materials found</p>
                      <p className="jt-empty-description">Import CSV or add items to get started.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                Object.entries(materialsBySupplier).sort(([a], [b]) => a.localeCompare(b)).map(([supplier, items]) => (
                  <>
                    <tr key={`supplier-${supplier}`} className="bg-muted/30 cursor-pointer" onClick={() => toggleSupplierExpanded(supplier)}>
                      <td>
                        <Checkbox
                          checked={items.every(m => selectedIds.has(m.id))}
                          onCheckedChange={() => toggleSelectSupplier(supplier)}
                          onClick={(e) => e.stopPropagation()}
                          data-testid={`checkbox-supplier-${supplier}`}
                        />
                      </td>
                      <td colSpan={9} className="font-semibold">
                        <div className="flex items-center gap-2">
                          {expandedSuppliers.has(supplier) ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                          {supplier}
                          <span className="text-xs font-normal text-muted-foreground">({items.length} items)</span>
                        </div>
                      </td>
                    </tr>
                    {expandedSuppliers.has(supplier) && items.map((material) => (
                      <tr key={material.id} data-testid={`row-material-${material.id}`}>
                        <td>
                          <Checkbox
                            checked={selectedIds.has(material.id)}
                            onCheckedChange={() => toggleSelectItem(material.id)}
                            data-testid={`checkbox-material-${material.id}`}
                          />
                        </td>
                        <td className="font-medium">{material.name}</td>
                        <td>
                          {material.category ? (
                            <span className="jt-badge jt-badge-neutral">
                              {material.category}
                            </span>
                          ) : "-"}
                        </td>
                        <td>{material.unit || "-"}</td>
                        <td className="text-right tabular-nums">{formatCurrency(material.unitCost || 0)}</td>
                        <td className="text-right tabular-nums">{formatCurrency(calculateSellPrice(material.unitCost, material.priceMarkupPct))}</td>
                        <td className="text-center text-muted-foreground">-</td>
                        <td>{material.costType || "Materials"}</td>
                        <td className="text-center">
                          <button
                            onClick={() => handleToggleActive(material)}
                            className={`w-10 h-5 rounded-full relative transition-colors ${material.isActive ? 'bg-primary' : 'bg-muted'}`}
                            data-testid={`toggle-active-${material.id}`}
                          >
                            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${material.isActive ? 'left-5' : 'left-0.5'}`} />
                          </button>
                        </td>
                        <td className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditMaterial(material);
                                setEditMarkupPct(String(material.priceMarkupPct || 0));
                                setEditUnitCost(String(material.unitCost || 0));
                              }}
                              data-testid={`button-edit-${material.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                if (confirm("Delete this material?")) {
                                  deleteMaterialMutation.mutate(material.id);
                                }
                              }}
                              data-testid={`button-delete-${material.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!editMaterial} onOpenChange={(open) => !open && setEditMaterial(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Material</DialogTitle>
            <DialogDescription>
              Update pricing for this material
            </DialogDescription>
          </DialogHeader>
          {editMaterial && (
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label className="text-muted-foreground">Material</Label>
                <p className="font-medium">{editMaterial.name}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Supplier</Label>
                  <p>{editMaterial.supplier || "-"}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Category</Label>
                  <p>{editMaterial.category || "-"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-cost">Unit Cost</Label>
                  <Input
                    id="edit-cost"
                    type="number"
                    step="0.01"
                    value={editUnitCost}
                    onChange={(e) => setEditUnitCost(e.target.value)}
                    data-testid="input-edit-cost"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-markup">Markup %</Label>
                  <Input
                    id="edit-markup"
                    type="number"
                    step="0.1"
                    value={editMarkupPct}
                    onChange={(e) => setEditMarkupPct(e.target.value)}
                    data-testid="input-edit-markup"
                  />
                </div>
              </div>
              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm text-muted-foreground">
                  Sell price:{" "}
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatCurrency(calculateSellPrice(parseFloat(editUnitCost) || 0, parseFloat(editMarkupPct) || 0))}
                  </span>
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMaterial(null)} data-testid="button-cancel-edit">
              Cancel
            </Button>
            <Button onClick={handleUpdateMaterial} disabled={updateMaterialMutation.isPending} data-testid="button-save-edit">
              {updateMaterialMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkEditOpen} onOpenChange={setBulkEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Edit {selectedIds.size} Items</DialogTitle>
            <DialogDescription>
              Apply changes to all selected materials
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="bulk-markup">Set Markup % (leave blank to skip)</Label>
              <Input
                id="bulk-markup"
                type="number"
                step="0.1"
                value={bulkMarkupPct}
                onChange={(e) => setBulkMarkupPct(e.target.value)}
                placeholder="e.g., 15"
                data-testid="input-bulk-markup"
              />
            </div>
            <div className="space-y-2">
              <Label>Adjust Unit Cost</Label>
              <div className="flex gap-2">
                <Select value={bulkCostChangeType} onValueChange={(v: "percent" | "fixed") => setBulkCostChangeType(v)}>
                  <SelectTrigger className="w-[120px]" data-testid="select-cost-change-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">% Change</SelectItem>
                    <SelectItem value="fixed">$ Change</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  step="0.01"
                  value={bulkUnitCostChange}
                  onChange={(e) => setBulkUnitCostChange(e.target.value)}
                  placeholder={bulkCostChangeType === "percent" ? "e.g., 5" : "e.g., 1.50"}
                  className="flex-1"
                  data-testid="input-bulk-cost-change"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {bulkCostChangeType === "percent" 
                  ? "Enter positive or negative percentage (e.g., 5 for +5%, -10 for -10%)" 
                  : "Enter dollar amount to add or subtract"}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkEdit} disabled={bulkEditMutation.isPending}>
              {bulkEditMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <DollarSign className="h-4 w-4 mr-2" />
              )}
              Apply Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
