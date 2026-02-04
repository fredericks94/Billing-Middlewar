import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, ChevronDown, Plus, Search, Pencil, Trash2, Layers, Home, Tag, Package, GripVertical, Lock, Unlock, Link2, Unlink2, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { TakeoffWorkspaceItem } from "@shared/schema";

interface TakeoffItemTreeProps {
  takeoffId: number;
  selectedItemId: number | null;
  onSelectItem: (itemId: number | null) => void;
}

interface TreeNode {
  id: string;
  label: string;
  type: "level" | "room" | "category" | "item";
  item?: TakeoffWorkspaceItem;
  children: TreeNode[];
  level?: string;
  room?: string;
  category?: string;
}

const ITEM_COLORS = [
  { value: "#3B82F6", label: "Blue" },
  { value: "#10B981", label: "Green" },
  { value: "#F59E0B", label: "Orange" },
  { value: "#EF4444", label: "Red" },
  { value: "#8B5CF6", label: "Purple" },
  { value: "#EC4899", label: "Pink" },
  { value: "#06B6D4", label: "Cyan" },
  { value: "#84CC16", label: "Lime" },
];

const UNITS = ["m²", "m", "ea", "lm", "sqm", "sheets", "pcs"];

export function TakeoffItemTree({ takeoffId, selectedItemId, onSelectItem }: TakeoffItemTreeProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TakeoffWorkspaceItem | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<TakeoffWorkspaceItem | null>(null);
  const [draggedItemId, setDraggedItemId] = useState<number | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<number | null>(null);
  
  const [formData, setFormData] = useState({
    level: "",
    room: "",
    category: "",
    itemType: "",
    name: "",
    unit: "m²",
    color: "#3B82F6",
    isLocked: false,
  });

  const { data: items = [], isLoading } = useQuery<TakeoffWorkspaceItem[]>({
    queryKey: ["/api/takeoffs", takeoffId, "items"],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs/${takeoffId}/items`);
      if (!res.ok) throw new Error("Failed to fetch items");
      return res.json();
    },
    enabled: !!takeoffId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return apiRequest("POST", `/api/takeoffs/${takeoffId}/items`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      setIsCreateDialogOpen(false);
      resetForm();
      toast({ title: "Item created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create item", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<typeof formData> }) => {
      return apiRequest("PATCH", `/api/takeoff-items/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      setEditingItem(null);
      resetForm();
      toast({ title: "Item updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update item", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/takeoff-items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      setDeleteConfirmItem(null);
      if (selectedItemId === deleteConfirmItem?.id) {
        onSelectItem(null);
      }
      toast({ title: "Item deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete item", variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ id, sortOrder }: { id: number; sortOrder: number }) => {
      return apiRequest("PATCH", `/api/takeoff-items/${id}`, { sortOrder });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
    },
  });

  const linkToScopeMutation = useMutation({
    mutationFn: async ({ itemId, createNew }: { itemId: number; createNew?: boolean }) => {
      return apiRequest("POST", `/api/takeoff-items/${itemId}/scope-link`, { createNew });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      toast({ title: "Item linked to scope successfully" });
    },
    onError: () => {
      toast({ title: "Failed to link item to scope", variant: "destructive" });
    },
  });

  const unlinkFromScopeMutation = useMutation({
    mutationFn: async (itemId: number) => {
      return apiRequest("DELETE", `/api/takeoff-items/${itemId}/scope-link`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs", takeoffId, "items"] });
      toast({ title: "Item unlinked from scope" });
    },
    onError: () => {
      toast({ title: "Failed to unlink item from scope", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      level: "",
      room: "",
      category: "",
      itemType: "",
      name: "",
      unit: "m²",
      color: "#3B82F6",
      isLocked: false,
    });
  };

  const openEditDialog = (item: TakeoffWorkspaceItem) => {
    if ((item as any).isLocked) {
      toast({ title: "This item is locked and cannot be edited", variant: "destructive" });
      return;
    }
    setFormData({
      level: item.level || "",
      room: item.room || "",
      category: item.category || "",
      itemType: item.itemType || "",
      name: item.name,
      unit: item.unit,
      color: item.color || "#3B82F6",
      isLocked: (item as any).isLocked || false,
    });
    setEditingItem(item);
  };

  const openQuickAdd = (prefill: { level?: string; room?: string; category?: string }) => {
    setFormData({
      level: prefill.level || "",
      room: prefill.room || "",
      category: prefill.category || "",
      itemType: "",
      name: "",
      unit: "m²",
      color: ITEM_COLORS[Math.floor(Math.random() * ITEM_COLORS.length)].value,
      isLocked: false,
    });
    setIsCreateDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.unit) {
      toast({ title: "Name and unit are required", variant: "destructive" });
      return;
    }
    
    if (editingItem) {
      updateMutation.mutate({ id: editingItem.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const toggleNode = (nodeId: string) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const handleDragStart = (e: React.DragEvent, itemId: number) => {
    setDraggedItemId(itemId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, itemId: number) => {
    e.preventDefault();
    if (draggedItemId !== itemId) {
      setDragOverItemId(itemId);
    }
  };

  const handleDragLeave = () => {
    setDragOverItemId(null);
  };

  const handleDrop = (e: React.DragEvent, targetItemId: number) => {
    e.preventDefault();
    if (!draggedItemId || draggedItemId === targetItemId) {
      setDraggedItemId(null);
      setDragOverItemId(null);
      return;
    }

    const draggedItem = items.find(i => i.id === draggedItemId);
    const targetItem = items.find(i => i.id === targetItemId);

    if (draggedItem && targetItem) {
      if (draggedItem.category === targetItem.category && 
          draggedItem.room === targetItem.room && 
          draggedItem.level === targetItem.level) {
        const newSortOrder = targetItem.sortOrder;
        reorderMutation.mutate({ id: draggedItemId, sortOrder: newSortOrder });
      }
    }

    setDraggedItemId(null);
    setDragOverItemId(null);
  };

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }
    
    if (e.key === "/" || e.key === "?") {
      e.preventDefault();
      searchInputRef.current?.focus();
    } else if (e.key === "n" || e.key === "N") {
      e.preventDefault();
      openQuickAdd({});
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener("keydown", handleKeyDown as any);
      return () => container.removeEventListener("keydown", handleKeyDown as any);
    }
  }, [handleKeyDown]);

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const query = searchQuery.toLowerCase();
    return items.filter((item) => 
      item.name.toLowerCase().includes(query) ||
      item.level?.toLowerCase().includes(query) ||
      item.room?.toLowerCase().includes(query) ||
      item.category?.toLowerCase().includes(query)
    );
  }, [items, searchQuery]);

  const sortedItems = useMemo(() => {
    return [...filteredItems].sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) {
        return a.sortOrder - b.sortOrder;
      }
      return a.name.localeCompare(b.name);
    });
  }, [filteredItems]);

  const treeData = useMemo(() => {
    const levelMap = new Map<string, Map<string, Map<string, TakeoffWorkspaceItem[]>>>();
    
    for (const item of sortedItems) {
      const level = item.level || "Unassigned";
      const room = item.room || "Unassigned";
      const category = item.category || "Uncategorized";
      
      if (!levelMap.has(level)) {
        levelMap.set(level, new Map());
      }
      const roomMap = levelMap.get(level)!;
      
      if (!roomMap.has(room)) {
        roomMap.set(room, new Map());
      }
      const categoryMap = roomMap.get(room)!;
      
      if (!categoryMap.has(category)) {
        categoryMap.set(category, []);
      }
      categoryMap.get(category)!.push(item);
    }
    
    const tree: TreeNode[] = [];
    
    for (const [level, roomMap] of levelMap) {
      const levelNode: TreeNode = {
        id: `level:${level}`,
        label: level,
        type: "level",
        level: level === "Unassigned" ? "" : level,
        children: [],
      };
      
      for (const [room, categoryMap] of roomMap) {
        const roomNode: TreeNode = {
          id: `room:${level}:${room}`,
          label: room,
          type: "room",
          level: level === "Unassigned" ? "" : level,
          room: room === "Unassigned" ? "" : room,
          children: [],
        };
        
        for (const [category, categoryItems] of categoryMap) {
          const categoryNode: TreeNode = {
            id: `category:${level}:${room}:${category}`,
            label: category,
            type: "category",
            level: level === "Unassigned" ? "" : level,
            room: room === "Unassigned" ? "" : room,
            category: category === "Uncategorized" ? "" : category,
            children: categoryItems.map((item) => ({
              id: `item:${item.id}`,
              label: item.name,
              type: "item" as const,
              item,
              children: [],
            })),
          };
          roomNode.children.push(categoryNode);
        }
        levelNode.children.push(roomNode);
      }
      tree.push(levelNode);
    }
    
    return tree;
  }, [sortedItems]);

  const getNodeIcon = (type: TreeNode["type"]) => {
    switch (type) {
      case "level":
        return <Layers className="h-4 w-4 text-muted-foreground" />;
      case "room":
        return <Home className="h-4 w-4 text-muted-foreground" />;
      case "category":
        return <Tag className="h-4 w-4 text-muted-foreground" />;
      case "item":
        return <Package className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const countItems = (node: TreeNode): number => {
    if (node.type === "item") return 1;
    return node.children.reduce((acc, child) => acc + countItems(child), 0);
  };

  const renderNode = (node: TreeNode, depth: number = 0) => {
    const isExpanded = expandedNodes.has(node.id);
    const hasChildren = node.children.length > 0;
    const isSelected = node.type === "item" && node.item?.id === selectedItemId;
    const isDragOver = node.type === "item" && node.item?.id === dragOverItemId;
    const isLocked = node.type === "item" && (node.item as any)?.isLocked;
    
    return (
      <div key={node.id} className="group">
        <div
          className={cn(
            "flex items-center gap-1 py-1.5 px-2 rounded-md cursor-pointer hover-elevate",
            isSelected && "bg-accent",
            isDragOver && "border-2 border-primary",
            depth > 0 && "ml-4"
          )}
          onClick={() => {
            if (node.type === "item" && node.item) {
              onSelectItem(node.item.id);
            } else if (hasChildren) {
              toggleNode(node.id);
            }
          }}
          draggable={node.type === "item"}
          onDragStart={(e) => node.type === "item" && node.item && handleDragStart(e, node.item.id)}
          onDragOver={(e) => node.type === "item" && node.item && handleDragOver(e, node.item.id)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => node.type === "item" && node.item && handleDrop(e, node.item.id)}
          data-testid={`tree-node-${node.id}`}
        >
          {node.type === "item" && (
            <GripVertical className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 cursor-grab" />
          )}
          
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleNode(node.id);
              }}
              className="p-0.5"
              data-testid={`toggle-${node.id}`}
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          ) : (
            <span className="w-5" />
          )}
          
          {getNodeIcon(node.type)}
          
          <span className="flex-1 truncate text-sm">{node.label}</span>
          
          {node.type === "item" && node.item && (
            <div className="flex items-center gap-1">
              {isLocked && <Lock className="h-3 w-3 text-muted-foreground" />}
              {(node.item as any).scopeItemId && (
                <Badge variant="outline" className="text-xs gap-1 text-green-600 border-green-600/50">
                  <CheckCircle className="h-3 w-3" />
                  Linked
                </Badge>
              )}
              {node.item.color && (
                <div
                  className="w-3 h-3 rounded-full border border-border"
                  style={{ backgroundColor: node.item.color }}
                />
              )}
              <Badge variant="secondary" className="text-xs">
                {node.item.totalQuantity.toFixed(2)} {node.item.unit}
              </Badge>
              {(node.item as any).scopeItemId ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100 text-orange-500"
                  onClick={(e) => {
                    e.stopPropagation();
                    unlinkFromScopeMutation.mutate(node.item!.id);
                  }}
                  title="Unlink from scope"
                  data-testid={`unlink-scope-${node.item.id}`}
                >
                  <Unlink2 className="h-3 w-3" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100 text-green-600"
                  onClick={(e) => {
                    e.stopPropagation();
                    linkToScopeMutation.mutate({ itemId: node.item!.id, createNew: true });
                  }}
                  title="Link to scope (create new scope item)"
                  data-testid={`link-scope-${node.item.id}`}
                >
                  <Link2 className="h-3 w-3" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  openEditDialog(node.item!);
                }}
                data-testid={`edit-item-${node.item.id}`}
              >
                <Pencil className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100 text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteConfirmItem(node.item!);
                }}
                data-testid={`delete-item-${node.item.id}`}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          )}
          
          {node.type !== "item" && (
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="text-xs">
                {countItems(node)}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  if (node.type === "level") {
                    openQuickAdd({ level: node.level });
                  } else if (node.type === "room") {
                    openQuickAdd({ level: node.level, room: node.room });
                  } else if (node.type === "category") {
                    openQuickAdd({ level: node.level, room: node.room, category: node.category });
                  }
                }}
                data-testid={`quick-add-${node.id}`}
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
        
        {isExpanded && hasChildren && (
          <div>
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground">
        Loading items...
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex flex-col h-full" tabIndex={0}>
      <div className="flex items-center gap-2 p-3 border-b">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            placeholder="Search items... (press /)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
            data-testid="input-search-items"
          />
        </div>
        <Button
          size="sm"
          onClick={() => openQuickAdd({})}
          data-testid="button-create-item"
          title="Add new item (N)"
        >
          <Plus className="h-4 w-4 mr-1" />
          Add
        </Button>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-2">
          {treeData.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? "No items match your search" : "No items yet. Click Add to create one."}
            </div>
          ) : (
            treeData.map((node) => renderNode(node))
          )}
        </div>
      </ScrollArea>

      <div className="p-2 border-t text-xs text-muted-foreground">
        <kbd className="px-1 py-0.5 bg-muted rounded">N</kbd> New item
        <span className="mx-2">|</span>
        <kbd className="px-1 py-0.5 bg-muted rounded">/</kbd> Search
      </div>

      <Dialog open={isCreateDialogOpen || !!editingItem} onOpenChange={(open) => {
        if (!open) {
          setIsCreateDialogOpen(false);
          setEditingItem(null);
          resetForm();
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Item" : "Create New Item"}</DialogTitle>
            <DialogDescription>
              {editingItem ? "Update the item details below." : "Add a new takeoff item to the hierarchy."}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="level">Level</Label>
                <Input
                  id="level"
                  placeholder="e.g., Ground Floor"
                  value={formData.level}
                  onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                  data-testid="input-item-level"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="room">Room</Label>
                <Input
                  id="room"
                  placeholder="e.g., Living Room"
                  value={formData.room}
                  onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                  data-testid="input-item-room"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  placeholder="e.g., Plasterboard"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  data-testid="input-item-category"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="itemType">Item Type</Label>
                <Input
                  id="itemType"
                  placeholder="e.g., Ceiling"
                  value={formData.itemType}
                  onChange={(e) => setFormData({ ...formData, itemType: e.target.value })}
                  data-testid="input-item-type"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                placeholder="e.g., 10mm Plasterboard Ceiling"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                data-testid="input-item-name"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unit">Unit *</Label>
                <Select
                  value={formData.unit}
                  onValueChange={(value) => setFormData({ ...formData, unit: value })}
                >
                  <SelectTrigger data-testid="select-item-unit">
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((unit) => (
                      <SelectItem key={unit} value={unit}>{unit}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="color">Color</Label>
                <Select
                  value={formData.color}
                  onValueChange={(value) => setFormData({ ...formData, color: value })}
                >
                  <SelectTrigger data-testid="select-item-color">
                    <SelectValue placeholder="Select color" />
                  </SelectTrigger>
                  <SelectContent>
                    {ITEM_COLORS.map((color) => (
                      <SelectItem key={color.value} value={color.value}>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: color.value }}
                          />
                          {color.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {editingItem && (
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="isLocked">Lock Item</Label>
                  <p className="text-xs text-muted-foreground">Prevent edits to this item</p>
                </div>
                <Switch
                  id="isLocked"
                  checked={formData.isLocked}
                  onCheckedChange={(checked) => setFormData({ ...formData, isLocked: checked })}
                  data-testid="switch-item-locked"
                />
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateDialogOpen(false);
                setEditingItem(null);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-submit-item"
            >
              {editingItem ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirmItem} onOpenChange={(open) => !open && setDeleteConfirmItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deleteConfirmItem?.name}"? This will also delete all associated shapes. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmItem(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirmItem && deleteMutation.mutate(deleteConfirmItem.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
