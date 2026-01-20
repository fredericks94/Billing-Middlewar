import { useState, useMemo, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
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
  Plus,
  Upload,
  Search,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Package,
  Code,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type { CatalogItem } from "@shared/schema";

const catalogItemFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional().default(""),
  quantityFormula: z.string().optional().default(""),
  unit: z.string().optional().default(""),
  unitCost: z.coerce.number().min(0, "Unit cost must be 0 or greater").default(0),
  unitPrice: z.coerce.number().min(0, "Unit price must be 0 or greater").default(0),
  costCode: z.string().optional().default(""),
  costType: z.string().optional().default(""),
  category: z.string().optional().default(""),
  isTaxable: z.boolean().default(true),
  isActive: z.boolean().default(true),
  costItemId: z.string().optional().nullable(),
});

type CatalogItemFormValues = z.infer<typeof catalogItemFormSchema>;

const COST_TYPES = ["Materials", "Labor", "Subcontractor", "Equipment", "Other"];

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

export default function CatalogManagementPage() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("__all__");
  const [activeFilter, setActiveFilter] = useState<string>("__all__");
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<CatalogItem | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const { data: catalogItems, isLoading } = useQuery<CatalogItem[]>({
    queryKey: ["/api/catalog-items"],
  });

  const categories = useMemo(() => {
    if (!catalogItems) return [];
    const uniqueCategories = [...new Set(catalogItems.map((item) => item.category).filter(Boolean))];
    return uniqueCategories.sort();
  }, [catalogItems]);

  const filteredItems = useMemo(() => {
    if (!catalogItems) return [];
    return catalogItems.filter((item) => {
      const matchesSearch =
        searchQuery === "" ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.description?.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory = categoryFilter === "__all__" || item.category === categoryFilter;
      const matchesActive =
        activeFilter === "__all__" ||
        (activeFilter === "active" && item.isActive) ||
        (activeFilter === "inactive" && !item.isActive);
      return matchesSearch && matchesCategory && matchesActive;
    });
  }, [catalogItems, searchQuery, categoryFilter, activeFilter]);

  const itemsByCategory = useMemo(() => {
    const grouped: Record<string, CatalogItem[]> = {};
    filteredItems.forEach((item) => {
      const category = item.category || "Uncategorized";
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(item);
    });
    return grouped;
  }, [filteredItems]);

  const toggleCategoryExpanded = (category: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(category)) {
        newSet.delete(category);
      } else {
        newSet.add(category);
      }
      return newSet;
    });
  };

  const form = useForm<CatalogItemFormValues>({
    resolver: zodResolver(catalogItemFormSchema),
    defaultValues: {
      name: "",
      description: "",
      quantityFormula: "",
      unit: "",
      unitCost: 0,
      unitPrice: 0,
      costCode: "",
      costType: "",
      category: "",
      isTaxable: true,
      isActive: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CatalogItemFormValues) => {
      const response = await apiRequest("POST", "/api/catalog-items", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog-items"] });
      setIsItemDialogOpen(false);
      form.reset();
      toast({ title: "Catalog item created", description: "New item has been added to the catalog." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to create item.", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<CatalogItemFormValues> }) => {
      const response = await apiRequest("PATCH", `/api/catalog-items/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog-items"] });
      setIsItemDialogOpen(false);
      setEditingItem(null);
      form.reset();
      toast({ title: "Catalog item updated", description: "Item has been updated successfully." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update item.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/catalog-items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog-items"] });
      setDeletingItem(null);
      toast({ title: "Catalog item deleted", description: "Item has been removed from the catalog." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to delete item.", variant: "destructive" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const response = await apiRequest("PATCH", `/api/catalog-items/${id}`, { isActive });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog-items"] });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update status.", variant: "destructive" });
    },
  });

  const handleOpenCreate = () => {
    form.reset({
      name: "",
      description: "",
      quantityFormula: "",
      unit: "",
      unitCost: 0,
      unitPrice: 0,
      costCode: "",
      costType: "",
      category: "",
      isTaxable: true,
      isActive: true,
    });
    setEditingItem(null);
    setIsItemDialogOpen(true);
  };

  const handleOpenEdit = (item: CatalogItem) => {
    form.reset({
      name: item.name,
      description: item.description || "",
      quantityFormula: item.quantityFormula || "",
      unit: item.unit || "",
      unitCost: item.unitCost || 0,
      unitPrice: item.unitPrice || 0,
      costCode: item.costCode || "",
      costType: item.costType || "",
      category: item.category || "",
      isTaxable: item.isTaxable ?? true,
      isActive: item.isActive ?? true,
    });
    setEditingItem(item);
    setIsItemDialogOpen(true);
  };

  const handleSubmit = (values: CatalogItemFormValues) => {
    if (editingItem) {
      updateMutation.mutate({ id: editingItem.id, data: values });
    } else {
      createMutation.mutate(values);
    }
  };

  const handleDelete = (item: CatalogItem) => {
    setDeletingItem(item);
  };

  const handleConfirmDelete = () => {
    if (deletingItem) {
      deleteMutation.mutate(deletingItem.id);
    }
  };

  const handleToggleActive = (item: CatalogItem) => {
    toggleActiveMutation.mutate({ id: item.id, isActive: !item.isActive });
  };

  const handleUploadCSV = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/catalog-items/upload-csv", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Upload failed");
      }

      const result = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/catalog-items"] });
      setIsUploadDialogOpen(false);
      toast({
        title: "CSV imported successfully",
        description: `${result.imported || result.count || 0} items imported.`,
      });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to import CSV.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div className="flex items-center gap-3">
          <Package className="h-6 w-6 text-primary" />
          <h1 className="jt-page-title" data-testid="text-page-title">Material Catalog</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={() => setIsUploadDialogOpen(true)}
            data-testid="button-upload-csv"
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload CSV
          </Button>
          <Button className="neon-glow" onClick={handleOpenCreate} data-testid="button-add-item">
            <Plus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>
      </div>

      <div className="jt-toolbar">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-[320px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[180px]" data-testid="select-category-filter">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat!}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={activeFilter} onValueChange={setActiveFilter}>
            <SelectTrigger className="w-[140px]" data-testid="select-active-filter">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="text-sm text-muted-foreground" data-testid="text-item-count">
          {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
        </div>
      </div>

      <div className="jt-page-content">
        <div className="glass-panel rounded-lg overflow-hidden">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-8 text-center">
              <FileSpreadsheet className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No catalog items found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery || categoryFilter !== "__all__" || activeFilter !== "__all__"
                  ? "Try adjusting your filters"
                  : "Get started by adding items or uploading a CSV"}
              </p>
              <Button className="neon-glow" onClick={handleOpenCreate} data-testid="button-add-first-item">
                <Plus className="h-4 w-4 mr-2" />
                Add First Item
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Unit Cost</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead>Formula</TableHead>
                  <TableHead>Cost Type</TableHead>
                  <TableHead className="text-center">Active</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(itemsByCategory).sort(([a], [b]) => a.localeCompare(b)).map(([category, items]) => (
                  <>
                    <TableRow 
                      key={`category-${category}`} 
                      className="bg-muted/30 cursor-pointer hover-elevate"
                      onClick={() => toggleCategoryExpanded(category)}
                      data-testid={`row-category-${category}`}
                    >
                      <TableCell className="w-8">
                        {expandedCategories.has(category) ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell colSpan={8}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{category}</span>
                          <Badge variant="secondary" className="text-xs">{items.length}</Badge>
                        </div>
                      </TableCell>
                    </TableRow>
                    {expandedCategories.has(category) && items.map((item) => (
                      <TableRow
                        key={item.id}
                        className="hover-elevate cursor-pointer"
                        onClick={() => handleOpenEdit(item)}
                        data-testid={`row-catalog-item-${item.id}`}
                      >
                        <TableCell></TableCell>
                        <TableCell className="font-medium pl-6" data-testid={`text-name-${item.id}`}>
                          {item.name}
                        </TableCell>
                        <TableCell data-testid={`text-unit-${item.id}`}>
                          {item.unit || <span className="text-muted-foreground">-</span>}
                        </TableCell>
                        <TableCell className="text-right font-mono" data-testid={`text-unit-cost-${item.id}`}>
                          {formatCurrency(item.unitCost)}
                        </TableCell>
                        <TableCell className="text-right font-mono" data-testid={`text-unit-price-${item.id}`}>
                          {formatCurrency(item.unitPrice)}
                        </TableCell>
                        <TableCell data-testid={`text-formula-${item.id}`}>
                          {item.quantityFormula ? (
                            <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                              <Code className="inline h-3 w-3 mr-1" />
                              {item.quantityFormula.length > 30
                                ? `${item.quantityFormula.substring(0, 30)}...`
                                : item.quantityFormula}
                            </code>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell data-testid={`text-cost-type-${item.id}`}>
                          {item.costType || <span className="text-muted-foreground">-</span>}
                        </TableCell>
                        <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                          <Switch
                            checked={item.isActive ?? true}
                            onCheckedChange={() => handleToggleActive(item)}
                            data-testid={`switch-active-${item.id}`}
                          />
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleOpenEdit(item)}
                              data-testid={`button-edit-${item.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleDelete(item)}
                              data-testid={`button-delete-${item.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      <Dialog open={isItemDialogOpen} onOpenChange={setIsItemDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingItem ? "Edit Catalog Item" : "Add Catalog Item"}
            </DialogTitle>
            <DialogDescription>
              {editingItem
                ? "Update the details for this catalog item."
                : "Add a new item to your material catalog."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., R6.0 Insulation Batts"
                        {...field}
                        data-testid="input-item-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Insulation"
                          {...field}
                          data-testid="input-item-category"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="costType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cost Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="select-cost-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {COST_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Optional description"
                        {...field}
                        data-testid="input-item-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="unit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., m², ea"
                          {...field}
                          data-testid="input-item-unit"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unitCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit Cost</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          {...field}
                          data-testid="input-unit-cost"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unitPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit Price</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          {...field}
                          data-testid="input-unit-price"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="quantityFormula"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity Formula</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='e.g., {Ceilings}/{R6.0 Coverage 580s}'
                        className="font-mono"
                        {...field}
                        data-testid="input-quantity-formula"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="costCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cost Code</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., INS-001"
                        {...field}
                        data-testid="input-cost-code"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex items-center gap-6">
                <FormField
                  control={form.control}
                  name="isTaxable"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2 space-y-0">
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-taxable"
                        />
                      </FormControl>
                      <FormLabel className="cursor-pointer">Taxable</FormLabel>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2 space-y-0">
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-form-active"
                        />
                      </FormControl>
                      <FormLabel className="cursor-pointer">Active</FormLabel>
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsItemDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="neon-glow"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingItem
                    ? "Update Item"
                    : "Add Item"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle data-testid="text-upload-dialog-title">Upload CSV</DialogTitle>
            <DialogDescription>
              Import catalog items from a CSV file.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-muted/50 p-4 rounded-lg space-y-2">
              <h4 className="text-sm font-medium">Expected CSV Format</h4>
              <p className="text-xs text-muted-foreground">
                Your CSV should include the following columns:
              </p>
              <div className="overflow-x-auto">
                <code className="block text-xs bg-muted p-2 rounded font-mono whitespace-nowrap">
                  name,category,unit,unitCost,unitPrice,quantityFormula,costType
                </code>
              </div>
              <p className="text-xs text-muted-foreground">
                Example: "Plasterboard 13mm,Plastering,m2,12.50,18.75,Walls,Materials"
              </p>
            </div>

            <div className="border-2 border-dashed border-muted rounded-lg p-6 text-center">
              <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground mb-3">
                Select a .csv file to upload
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md cursor-pointer hover:bg-primary/90 transition-colors">
                <Upload className="h-4 w-4" />
                <span>Choose File</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleUploadCSV}
                  disabled={isUploading}
                  className="hidden"
                  data-testid="input-csv-file"
                />
              </label>
              {fileInputRef.current?.files?.[0] && (
                <p className="text-sm text-muted-foreground mt-2">
                  Selected: {fileInputRef.current.files[0].name}
                </p>
              )}
            </div>

            {isUploading && (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-2">
                <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                Uploading and processing...
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsUploadDialogOpen(false)}
              disabled={isUploading}
              data-testid="button-close-upload"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingItem} onOpenChange={(open) => !open && setDeletingItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Catalog Item</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingItem?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
