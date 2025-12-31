import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
      const response = await apiRequest("/api/materials/bulk-price-update", {
        method: "POST",
        body: JSON.stringify(data),
      });
      return response;
    },
    onSuccess: (data) => {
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
      const response = await apiRequest(`/api/materials/${data.id}`, {
        method: "PATCH",
        body: JSON.stringify({ priceMarkupPct: data.priceMarkupPct }),
      });
      return response;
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
      const response = await apiRequest("/api/materials/import", {
        method: "POST",
        body: JSON.stringify({ items }),
      });
      return response;
    },
    onSuccess: (data) => {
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
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-semibold" data-testid="page-title">Materials Catalog</h1>
          <p className="text-sm text-muted-foreground">
            Manage your materials pricing and markups
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-import-csv">
                <Upload className="h-4 w-4 mr-2" />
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
              <Button data-testid="button-adjust-prices">
                <TrendingUp className="h-4 w-4 mr-2" />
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

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Package className="h-4 w-4" />
              Materials ({materials.length})
            </CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search materials..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-full sm:w-64"
                  data-testid="input-search-materials"
                />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full sm:w-48" data-testid="select-category-filter">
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
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-medium uppercase">Name</TableHead>
                  <TableHead className="text-xs font-medium uppercase hidden md:table-cell">Description</TableHead>
                  <TableHead className="text-xs font-medium uppercase">Category</TableHead>
                  <TableHead className="text-xs font-medium uppercase">Unit</TableHead>
                  <TableHead className="text-xs font-medium uppercase text-right">Unit Cost</TableHead>
                  <TableHead className="text-xs font-medium uppercase text-right">Markup %</TableHead>
                  <TableHead className="text-xs font-medium uppercase text-right">Sell Price</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {materials.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No materials found. Import CSV data to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  materials.map((material) => (
                    <TableRow
                      key={material.id}
                      className="cursor-pointer hover-elevate"
                      onClick={() => {
                        setEditMaterial(material);
                        setEditMarkupPct(String(material.priceMarkupPct || 0));
                      }}
                      data-testid={`row-material-${material.id}`}
                    >
                      <TableCell className="font-medium">{material.name}</TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground text-sm max-w-xs truncate">
                        {material.description || "-"}
                      </TableCell>
                      <TableCell>
                        {material.category ? (
                          <Badge variant="secondary" className="text-xs">
                            {material.category}
                          </Badge>
                        ) : "-"}
                      </TableCell>
                      <TableCell>{material.unit || "-"}</TableCell>
                      <TableCell className="text-right">{formatCurrency(material.unitCost || 0)}</TableCell>
                      <TableCell className="text-right">{material.priceMarkupPct || 0}%</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(calculateSellPrice(material.unitCost, material.priceMarkupPct))}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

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
                  <p>{formatCurrency(editMaterial.unitCost || 0)}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground">Current Sell Price</Label>
                  <p>{formatCurrency(calculateSellPrice(editMaterial.unitCost, editMaterial.priceMarkupPct))}</p>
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
                  <span className="font-semibold text-foreground">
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
