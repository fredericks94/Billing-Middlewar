import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
          <span className="jt-badge jt-badge-neutral text-[10px]">
            {node.itemCount}
          </span>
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
      return apiRequest("POST", "/api/quote-catalog", data);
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
      return apiRequest("PATCH", `/api/quote-catalog/${id}`, data);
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
      return apiRequest("DELETE", `/api/quote-catalog/${id}`);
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
      const res = await apiRequest("POST", "/api/quote-catalog/import-csv", { csv: csvContent, clearExisting: true });
      return res.json();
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
      const res = await apiRequest("POST", "/api/quote-catalog/seed-from-files");
      return res.json();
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
      <div className="jt-loading h-64" data-testid="loading-catalog">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div>
          <h1 className="jt-page-title" data-testid="text-page-title">Quote Catalog</h1>
          <p className="text-xs text-muted-foreground">
            Manage catalog items organized by cost groups
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => seedMutation.mutate()} 
            disabled={seedMutation.isPending}
            data-testid="button-seed-catalog"
          >
            <Upload className="h-4 w-4 mr-1.5" />
            {seedMutation.isPending ? "Seeding..." : "Seed from Files"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setImportDialogOpen(true)} data-testid="button-import-catalog">
            <Upload className="h-4 w-4 mr-1.5" />
            Import CSV
          </Button>
          <Button size="sm" onClick={openAddDialog} data-testid="button-add-catalog-item">
            <Plus className="h-4 w-4 mr-1.5" />
            Add Item
          </Button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        <div className="w-64 shrink-0 border-r bg-muted/20 flex flex-col">
          <div className="px-3 py-2 border-b">
            <span className="jt-section-header flex items-center gap-2">
              <FolderTree className="h-4 w-4" />
              Cost Groups
            </span>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-2">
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
                <span className="jt-badge jt-badge-neutral text-[10px] ml-auto">
                  {catalogItems.length}
                </span>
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
            </div>
          </ScrollArea>
        </div>

        <div className="flex-1 flex flex-col min-h-0">
          <div className="jt-toolbar justify-between">
            <span className="jt-breadcrumb" data-testid="text-selected-group">
              {selectedGroup ? selectedGroup.path : "All Catalog Items"}
            </span>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-8 pl-9 text-sm"
                data-testid="input-search-catalog"
              />
            </div>
          </div>

          <div className="jt-page-content">
            {filteredItems.length === 0 ? (
              <div className="jt-empty" data-testid="text-no-items">
                <Package className="jt-empty-icon" />
                <p className="jt-empty-title">No catalog items found</p>
                <p className="jt-empty-description">Try adjusting your search or add a new item</p>
              </div>
            ) : (
              <table className="jt-table jt-table-compact">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Quantity Formula</th>
                    <th>Unit</th>
                    <th className="text-right">Unit Cost</th>
                    <th className="text-right">Unit Price</th>
                    <th>Cost Code</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.id} data-testid={`row-catalog-item-${item.id}`}>
                      <td className="font-medium" data-testid={`text-item-name-${item.id}`}>
                        {item.name}
                      </td>
                      <td className="text-muted-foreground max-w-[200px] truncate" data-testid={`text-item-desc-${item.id}`}>
                        {item.description || "-"}
                      </td>
                      <td className="font-mono text-xs" data-testid={`text-item-formula-${item.id}`}>
                        {item.quantityFormula || "-"}
                      </td>
                      <td data-testid={`text-item-unit-${item.id}`}>{item.unit || "-"}</td>
                      <td className="text-right tabular-nums" data-testid={`text-item-cost-${item.id}`}>
                        {item.unitCost ? `$${item.unitCost.toFixed(2)}` : "-"}
                      </td>
                      <td className="text-right tabular-nums" data-testid={`text-item-price-${item.id}`}>
                        {item.unitPrice ? `$${item.unitPrice.toFixed(2)}` : "-"}
                      </td>
                      <td data-testid={`text-item-code-${item.id}`}>
                        {item.costCode ? (
                          <span className="jt-badge jt-badge-info">{item.costCode}</span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7" data-testid={`button-item-actions-${item.id}`}>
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
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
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
                  placeholder="e.g., m2"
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
                    <SelectItem value="Material">Material</SelectItem>
                    <SelectItem value="Equipment">Equipment</SelectItem>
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
            <DialogTitle data-testid="text-import-dialog-title">Import Catalog from CSV</DialogTitle>
            <DialogDescription>
              Upload a CSV file or paste CSV data to import catalog items.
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
              <Label htmlFor="csvText">Or Paste CSV Data</Label>
              <textarea
                id="csvText"
                className="flex min-h-[150px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                placeholder="Paste CSV data here..."
                value={csvData}
                onChange={(e) => setCsvData(e.target.value)}
                data-testid="textarea-csv-data"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportDialogOpen(false)} data-testid="button-cancel-import">
              Cancel
            </Button>
            <Button 
              onClick={handleImport} 
              disabled={importMutation.isPending}
              data-testid="button-confirm-import"
            >
              {importMutation.isPending ? "Importing..." : "Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
