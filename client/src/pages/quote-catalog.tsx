import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Upload,
  ChevronDown,
  ChevronRight,
  MoreVertical,
  Pencil,
  Trash2,
  Search,
  FolderTree,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { QuoteCatalogItem, InsertQuoteCatalogItem, CostGroup } from "@shared/schema";

interface TreeNode {
  id: number;
  name: string;
  path: string;
  parentId: number | null;
  children: TreeNode[];
  itemCount: number;
}

function buildTree(groups: CostGroup[], items: QuoteCatalogItem[]): TreeNode[] {
  const nodeMap = new Map<number, TreeNode>();
  const roots: TreeNode[] = [];

  groups.forEach((g) => {
    const itemCount = items.filter((i) => i.costGroupId === g.id).length;
    nodeMap.set(g.id, {
      id: g.id,
      name: g.name,
      path: g.path,
      parentId: g.parentId,
      children: [],
      itemCount,
    });
  });

  groups.forEach((g) => {
    const node = nodeMap.get(g.id)!;
    if (g.parentId && nodeMap.has(g.parentId)) {
      nodeMap.get(g.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

function TreeItem({
  node,
  selectedId,
  onSelect,
  expandedIds,
  onToggleExpand,
  level = 0,
}: {
  node: TreeNode;
  selectedId: number | null;
  onSelect: (id: number) => void;
  expandedIds: Set<number>;
  onToggleExpand: (id: number) => void;
  level?: number;
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer hover-elevate",
          isSelected && "bg-primary/10 text-primary"
        )}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={() => onSelect(node.id)}
        data-testid={`tree-node-${node.id}`}
      >
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.id);
            }}
            className="p-0.5"
            data-testid={`button-toggle-${node.id}`}
          >
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <div className="w-4" />
        )}
        <FolderTree className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm truncate flex-1" data-testid={`text-group-name-${node.id}`}>{node.name}</span>
        {node.itemCount > 0 && (
          <Badge variant="secondary" className="text-[10px] px-1.5">
            {node.itemCount}
          </Badge>
        )}
      </div>
      {hasChildren && isExpanded && (
        <div>
          {node.children.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              selectedId={selectedId}
              onSelect={onSelect}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function QuoteCatalogPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<QuoteCatalogItem | null>(null);
  const [formData, setFormData] = useState<Partial<InsertQuoteCatalogItem>>({
    name: "",
  });
  const [csvData, setCsvData] = useState("");

  const { data: costGroups = [], isLoading: groupsLoading } = useQuery<CostGroup[]>({
    queryKey: ["/api/cost-groups"],
  });

  const { data: catalogItems = [], isLoading: itemsLoading } = useQuery<QuoteCatalogItem[]>({
    queryKey: ["/api/quote-catalog"],
  });

  const tree = useMemo(() => buildTree(costGroups, catalogItems), [costGroups, catalogItems]);

  const filteredItems = useMemo(() => {
    let items = catalogItems;
    if (selectedGroupId) {
      items = items.filter((i) => i.costGroupId === selectedGroupId);
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(term) ||
          i.description?.toLowerCase().includes(term) ||
          i.costCode?.toLowerCase().includes(term)
      );
    }
    return items;
  }, [catalogItems, selectedGroupId, searchTerm]);

  const selectedGroup = costGroups.find((g) => g.id === selectedGroupId);

  const createMutation = useMutation({
    mutationFn: async (data: InsertQuoteCatalogItem) => {
      return apiRequest("/api/quote-catalog", { method: "POST", body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-catalog"] });
      toast({ title: "Catalog item created successfully" });
      closeDialog();
    },
    onError: () => {
      toast({ title: "Failed to create catalog item", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertQuoteCatalogItem> }) => {
      return apiRequest(`/api/quote-catalog/${id}`, { method: "PATCH", body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-catalog"] });
      toast({ title: "Catalog item updated successfully" });
      closeDialog();
    },
    onError: () => {
      toast({ title: "Failed to update catalog item", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/quote-catalog/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-catalog"] });
      toast({ title: "Catalog item deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete catalog item", variant: "destructive" });
    },
  });

  const importMutation = useMutation({
    mutationFn: async (csvContent: string) => {
      return apiRequest("/api/quote-catalog/import-csv", { 
        method: "POST", 
        body: JSON.stringify({ csv: csvContent, clearExisting: true }) 
      });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cost-groups"] });
      toast({ title: data.message || `Imported catalog items successfully` });
      setImportDialogOpen(false);
      setCsvData("");
    },
    onError: () => {
      toast({ title: "Failed to import catalog items", variant: "destructive" });
    },
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("/api/quote-catalog/seed-from-files", { method: "POST" });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cost-groups"] });
      toast({ title: data.message || "Database seeded successfully" });
    },
    onError: () => {
      toast({ title: "Failed to seed database from files", variant: "destructive" });
    },
  });

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingItem(null);
    setFormData({ name: "" });
  };

  const openAddDialog = () => {
    setEditingItem(null);
    setFormData({
      name: "",
      costGroupId: selectedGroupId || undefined,
      costGroupPath: selectedGroup?.path || undefined,
    });
    setDialogOpen(true);
  };

  const openEditDialog = (item: QuoteCatalogItem) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description || undefined,
      costGroupId: item.costGroupId || undefined,
      costGroupPath: item.costGroupPath || undefined,
      defaultQuantity: item.defaultQuantity || 0,
      quantityFormula: item.quantityFormula || undefined,
      unit: item.unit || undefined,
      unitCost: item.unitCost || 0,
      unitCostFormula: item.unitCostFormula || undefined,
      unitPrice: item.unitPrice || undefined,
      unitPriceFormula: item.unitPriceFormula || undefined,
      costCode: item.costCode || undefined,
      costType: item.costType || undefined,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    const data = formData as InsertQuoteCatalogItem;
    if (editingItem) {
      updateMutation.mutate({ id: editingItem.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleImport = () => {
    if (!csvData.trim()) {
      toast({ title: "Please paste CSV data or upload a file", variant: "destructive" });
      return;
    }
    importMutation.mutate(csvData);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        setCsvData(text);
      };
      reader.readAsText(file);
    }
  };

  const toggleExpand = (id: number) => {
    const newSet = new Set(expandedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedIds(newSet);
  };

  const isLoading = groupsLoading || itemsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-catalog">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 h-full flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Quote Catalog</h1>
          <p className="text-sm text-muted-foreground">
            Manage catalog items organized by cost groups
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => seedMutation.mutate()} 
            disabled={seedMutation.isPending}
            data-testid="button-seed-catalog"
          >
            <Upload className="h-4 w-4 mr-2" />
            {seedMutation.isPending ? "Seeding..." : "Seed from Files"}
          </Button>
          <Button variant="outline" onClick={() => setImportDialogOpen(true)} data-testid="button-import-catalog">
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Button onClick={openAddDialog} data-testid="button-add-catalog-item">
            <Plus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>
      </div>

      <div className="flex-1 flex gap-6 min-h-0">
        <Card className="w-72 shrink-0 flex flex-col">
          <CardHeader className="py-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary flex items-center gap-2">
              <FolderTree className="h-4 w-4" />
              Cost Groups
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 p-2 min-h-0">
            <ScrollArea className="h-full">
              <div
                className={cn(
                  "flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer hover-elevate mb-1",
                  !selectedGroupId && "bg-primary/10 text-primary"
                )}
                onClick={() => setSelectedGroupId(null)}
                data-testid="tree-node-all"
              >
                <Package className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">All Items</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 ml-auto">
                  {catalogItems.length}
                </Badge>
              </div>
              {tree.map((node) => (
                <TreeItem
                  key={node.id}
                  node={node}
                  selectedId={selectedGroupId}
                  onSelect={setSelectedGroupId}
                  expandedIds={expandedIds}
                  onToggleExpand={toggleExpand}
                />
              ))}
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="flex-1 flex flex-col min-h-0">
          <CardHeader className="py-3 flex flex-row items-center justify-between gap-4">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary" data-testid="text-selected-group">
              {selectedGroup ? selectedGroup.path : "All Catalog Items"}
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-catalog"
              />
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-0 min-h-0">
            <ScrollArea className="h-full">
              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground" data-testid="text-no-items">
                  No catalog items found.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Quantity Formula</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead className="text-right">Unit Cost</TableHead>
                      <TableHead className="text-right">Unit Price</TableHead>
                      <TableHead>Cost Code</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((item) => (
                      <TableRow key={item.id} data-testid={`row-catalog-item-${item.id}`}>
                        <TableCell className="font-medium" data-testid={`text-item-name-${item.id}`}>
                          {item.name}
                        </TableCell>
                        <TableCell className="text-muted-foreground max-w-[200px] truncate" data-testid={`text-item-desc-${item.id}`}>
                          {item.description || "-"}
                        </TableCell>
                        <TableCell className="font-mono text-xs" data-testid={`text-item-formula-${item.id}`}>
                          {item.quantityFormula || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-item-unit-${item.id}`}>{item.unit || "-"}</TableCell>
                        <TableCell className="text-right" data-testid={`text-item-cost-${item.id}`}>
                          {item.unitCost ? `$${item.unitCost.toFixed(2)}` : "-"}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-item-price-${item.id}`}>
                          {item.unitPrice ? `$${item.unitPrice.toFixed(2)}` : "-"}
                        </TableCell>
                        <TableCell className="text-muted-foreground" data-testid={`text-item-code-${item.id}`}>
                          {item.costCode || "-"}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" data-testid={`button-item-actions-${item.id}`}>
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEditDialog(item)} data-testid={`button-edit-item-${item.id}`}>
                                <Pencil className="h-4 w-4 mr-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => deleteMutation.mutate(item.id)}
                                className="text-destructive"
                                data-testid={`button-delete-item-${item.id}`}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle data-testid="text-item-dialog-title">
              {editingItem ? "Edit Catalog Item" : "Add Catalog Item"}
            </DialogTitle>
            <DialogDescription>
              {editingItem ? "Update the catalog item details below." : "Create a new catalog item."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="itemName">Name *</Label>
              <Input
                id="itemName"
                value={formData.name || ""}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Internal Plastering"
                data-testid="input-item-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="itemDesc">Description</Label>
              <Input
                id="itemDesc"
                value={formData.description || ""}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Item description"
                data-testid="input-item-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="costGroupId">Cost Group</Label>
              <Select
                value={formData.costGroupId?.toString() || ""}
                onValueChange={(v) => {
                  const group = costGroups.find((g) => g.id.toString() === v);
                  setFormData({
                    ...formData,
                    costGroupId: group?.id,
                    costGroupPath: group?.path,
                  });
                }}
              >
                <SelectTrigger data-testid="select-item-group">
                  <SelectValue placeholder="Select cost group" />
                </SelectTrigger>
                <SelectContent>
                  {costGroups.map((g) => (
                    <SelectItem key={g.id} value={g.id.toString()}>
                      {g.path}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantityFormula">Quantity Formula</Label>
                <Input
                  id="quantityFormula"
                  value={formData.quantityFormula || ""}
                  onChange={(e) => setFormData({ ...formData, quantityFormula: e.target.value })}
                  placeholder="e.g., {Ceilings}+{Walls}"
                  data-testid="input-item-quantity-formula"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit">Unit</Label>
                <Input
                  id="unit"
                  value={formData.unit || ""}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  placeholder="e.g., m²"
                  data-testid="input-item-unit"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unitCost">Unit Cost</Label>
                <Input
                  id="unitCost"
                  type="number"
                  step="0.01"
                  value={formData.unitCost || ""}
                  onChange={(e) => setFormData({ ...formData, unitCost: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                  data-testid="input-item-unit-cost"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unitPrice">Unit Price</Label>
                <Input
                  id="unitPrice"
                  type="number"
                  step="0.01"
                  value={formData.unitPrice || ""}
                  onChange={(e) => setFormData({ ...formData, unitPrice: parseFloat(e.target.value) || undefined })}
                  placeholder="0.00"
                  data-testid="input-item-unit-price"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="costCode">Cost Code</Label>
                <Input
                  id="costCode"
                  value={formData.costCode || ""}
                  onChange={(e) => setFormData({ ...formData, costCode: e.target.value })}
                  placeholder="e.g., LAB-001"
                  data-testid="input-item-cost-code"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="costType">Cost Type</Label>
                <Select
                  value={formData.costType || ""}
                  onValueChange={(v) => setFormData({ ...formData, costType: v })}
                >
                  <SelectTrigger data-testid="select-item-cost-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Labor">Labor</SelectItem>
                    <SelectItem value="Materials">Materials</SelectItem>
                    <SelectItem value="CSR Materials">CSR Materials</SelectItem>
                    <SelectItem value="Subcontractor">Subcontractor</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} data-testid="button-cancel-item">
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-item"
            >
              {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle data-testid="text-import-catalog-title">Import Catalog Items from CSV</DialogTitle>
            <DialogDescription>
              Upload a CSV file or paste CSV data. Expected format: Cost Group Template ID, Cost Group Template Name, Cost Group Name, Cost Item ID, Cost Item Name, etc.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="csvFile">Upload CSV File</Label>
              <Input
                id="csvFile"
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                data-testid="input-csv-file"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="csvText">Or paste CSV data</Label>
              <Textarea
                id="csvText"
                value={csvData}
                onChange={(e) => setCsvData(e.target.value)}
                placeholder="Paste CSV content here..."
                className="min-h-[150px] font-mono text-xs"
                data-testid="textarea-csv-catalog"
              />
            </div>
            {csvData && (
              <div className="text-sm text-muted-foreground">
                CSV loaded: {csvData.split("\n").length} lines
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setImportDialogOpen(false); setCsvData(""); }} data-testid="button-cancel-catalog-import">
              Cancel
            </Button>
            <Button onClick={handleImport} disabled={importMutation.isPending || !csvData} data-testid="button-submit-catalog-import">
              {importMutation.isPending ? "Importing..." : "Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
