import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Loader2, Search, TrendingUp, Upload, Package, X, Save } from "lucide-react";
import type { MaterialCatalogItem } from "@shared/schema";

export default function MaterialsCatalogPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [adjustPricesOpen, setAdjustPricesOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [editMaterial, setEditMaterial] = useState<MaterialCatalogItem | null>(null);
  const [adjustCategory, setAdjustCategory] = useState<string>("all");
  const [adjustMarkupPct, setAdjustMarkupPct] = useState<string>("0");
  const [adjustReason, setAdjustReason] = useState("");
  const [csvData, setCsvData] = useState("");
  const [editMarkupPct, setEditMarkupPct] = useState<string>("0");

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

  const affectedItemsCount = useMemo(() => {
    if (adjustCategory === "all") {
      return materials.length;
    }
    return materials.filter(m => m.category === adjustCategory).length;
  }, [materials, adjustCategory]);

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

  const updateMaterialMutation = useMutation({
    mutationFn: async (data: { id: number; priceMarkupPct: number }) => {
      const response = await apiRequest("PATCH", `/api/materials/${data.id}`, { priceMarkupPct: data.priceMarkupPct });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Material Updated",
        description: "Successfully updated material markup.",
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

  const importMutation = useMutation({
    mutationFn: async (items: Array<{ name: string; description?: string; category?: string; unit?: string; unitCost?: number }>) => {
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
    if (isNaN(markupPct)) {
      toast({
        title: "Invalid Input",
        description: "Please enter a valid markup percentage.",
        variant: "destructive",
      });
      return;
    }
    updateMaterialMutation.mutate({ id: editMaterial.id, priceMarkupPct: markupPct });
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
            <h1 className="jt-page-title" data-testid="page-title">Materials Catalog</h1>
            <p className="text-xs text-muted-foreground">
              {materials.length} items
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" data-testid="button-import-csv">
                <Upload className="h-4 w-4 mr-1.5" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Import Materials from CSV</DialogTitle>
                <DialogDescription>
                  Paste CSV data with columns: name, description, category, unit, unitCost
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="csv-data">CSV Data</Label>
                  <textarea
                    id="csv-data"
                    className="w-full h-48 p-3 text-sm border rounded-md bg-background font-mono"
                    placeholder="name,description,category,unit,unitCost&#10;Plasterboard 10mm,Standard 10mm plasterboard,Plasterboard,Each,12.50&#10;..."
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

          <Dialog open={adjustPricesOpen} onOpenChange={setAdjustPricesOpen}>
            <DialogTrigger asChild>
              <Button size="sm" data-testid="button-adjust-prices">
                <TrendingUp className="h-4 w-4 mr-1.5" />
                Adjust Prices
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Bulk Price Adjustment</DialogTitle>
                <DialogDescription>
                  Apply a markup percentage to all items in a category or all items
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="adjust-category">Category</Label>
                  <Select value={adjustCategory} onValueChange={setAdjustCategory}>
                    <SelectTrigger data-testid="select-adjust-category">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Items</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat!}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="markup-pct">Markup Percentage (%)</Label>
                  <Input
                    id="markup-pct"
                    type="number"
                    step="0.1"
                    value={adjustMarkupPct}
                    onChange={(e) => setAdjustMarkupPct(e.target.value)}
                    placeholder="e.g., 15"
                    data-testid="input-markup-pct"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reason">Reason (optional)</Label>
                  <Input
                    id="reason"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder="e.g., Supplier price increase"
                    data-testid="input-adjust-reason"
                  />
                </div>
                <div className="p-3 bg-muted rounded-md">
                  <p className="text-sm text-muted-foreground">
                    This will update <span className="font-semibold text-foreground">{affectedItemsCount}</span> items
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAdjustPricesOpen(false)} data-testid="button-cancel-adjust">
                  Cancel
                </Button>
                <Button onClick={handleBulkUpdate} disabled={bulkUpdateMutation.isPending} data-testid="button-apply-adjust">
                  {bulkUpdateMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <TrendingUp className="h-4 w-4 mr-2" />
                  )}
                  Apply
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="jt-toolbar flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search materials..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 h-9"
            data-testid="input-search-materials"
          />
        </div>
        <div className="jt-toolbar-divider hidden sm:block" />
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px] h-9" data-testid="select-category-filter">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat!}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="jt-page-content">
        <div className="overflow-x-auto">
          <table className="jt-table jt-table-compact">
            <thead>
              <tr>
                <th>Name</th>
                <th className="hidden md:table-cell">Description</th>
                <th>Category</th>
                <th>Unit</th>
                <th className="text-right">Unit Cost</th>
                <th className="text-right">Markup %</th>
                <th className="text-right">Sell Price</th>
              </tr>
            </thead>
            <tbody>
              {materials.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="jt-empty">
                      <Package className="jt-empty-icon" />
                      <p className="jt-empty-title">No materials found</p>
                      <p className="jt-empty-description">Import CSV data to get started.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                materials.map((material) => (
                  <tr
                    key={material.id}
                    className="cursor-pointer"
                    onClick={() => {
                      setEditMaterial(material);
                      setEditMarkupPct(String(material.priceMarkupPct || 0));
                    }}
                    data-testid={`row-material-${material.id}`}
                  >
                    <td className="font-medium">{material.name}</td>
                    <td className="hidden md:table-cell text-muted-foreground max-w-xs truncate">
                      {material.description || "-"}
                    </td>
                    <td>
                      {material.category ? (
                        <span className="jt-badge jt-badge-neutral">
                          {material.category}
                        </span>
                      ) : "-"}
                    </td>
                    <td>{material.unit || "-"}</td>
                    <td className="text-right tabular-nums">{formatCurrency(material.unitCost || 0)}</td>
                    <td className="text-right tabular-nums">{material.priceMarkupPct || 0}%</td>
                    <td className="text-right tabular-nums font-medium">
                      {formatCurrency(calculateSellPrice(material.unitCost, material.priceMarkupPct))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!editMaterial} onOpenChange={(open) => !open && setEditMaterial(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Material Markup</DialogTitle>
            <DialogDescription>
              Update the markup percentage for this material
            </DialogDescription>
          </DialogHeader>
          {editMaterial && (
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label className="text-muted-foreground">Material</Label>
                <p className="font-medium">{editMaterial.name}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-muted-foreground">Category</Label>
                <p>{editMaterial.category || "-"}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Unit Cost</Label>
                  <p className="tabular-nums">{formatCurrency(editMaterial.unitCost || 0)}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Current Sell Price</Label>
                  <p className="tabular-nums">{formatCurrency(calculateSellPrice(editMaterial.unitCost, editMaterial.priceMarkupPct))}</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-markup">New Markup Percentage (%)</Label>
                <Input
                  id="edit-markup"
                  type="number"
                  step="0.1"
                  value={editMarkupPct}
                  onChange={(e) => setEditMarkupPct(e.target.value)}
                  data-testid="input-edit-markup"
                />
              </div>
              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm text-muted-foreground">
                  New sell price:{" "}
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatCurrency(calculateSellPrice(editMaterial.unitCost, parseFloat(editMarkupPct) || 0))}
                  </span>
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMaterial(null)} data-testid="button-cancel-edit">
              <X className="h-4 w-4 mr-2" />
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
    </div>
  );
}
