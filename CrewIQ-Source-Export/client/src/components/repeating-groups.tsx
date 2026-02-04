import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { 
  Copy, 
  Layers, 
  Plus, 
  Trash2, 
  X, 
  ChevronDown, 
  ChevronRight,
  Calculator,
  Building2
} from "lucide-react";
import type { JobScopeItem } from "@shared/schema";
import { cn } from "@/lib/utils";

interface RepeatingGroupsProps {
  jobId: string;
  scopeItems: JobScopeItem[];
  onGroupCreated?: () => void;
  className?: string;
}

interface RepeatGroup {
  id: string;
  name: string;
  count: number;
  items: JobScopeItem[];
  totalArea?: number;
  totalLinear?: number;
}

export function RepeatingGroups({ 
  jobId, 
  scopeItems, 
  onGroupCreated,
  className 
}: RepeatingGroupsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupCount, setNewGroupCount] = useState(1);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set());
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  
  const existingGroups = useMemo(() => {
    const groupMap = new Map<string, RepeatGroup>();
    
    scopeItems.forEach(item => {
      if (item.repeatGroupId && item.repeatGroupName) {
        if (!groupMap.has(item.repeatGroupId)) {
          groupMap.set(item.repeatGroupId, {
            id: item.repeatGroupId,
            name: item.repeatGroupName,
            count: item.repeatCount || 1,
            items: [],
            totalArea: 0,
            totalLinear: 0
          });
        }
        const group = groupMap.get(item.repeatGroupId)!;
        group.items.push(item);
        
        const qty = item.finalQuantity || item.validatedQuantity || item.aiQuantity || 0;
        if (item.unit === "sqm") {
          group.totalArea = (group.totalArea || 0) + qty;
        } else if (item.unit === "lm") {
          group.totalLinear = (group.totalLinear || 0) + qty;
        }
      }
    });
    
    return Array.from(groupMap.values());
  }, [scopeItems]);
  
  const ungroupedItems = useMemo(() => {
    return scopeItems.filter(item => !item.repeatGroupId && !item.isDeleted);
  }, [scopeItems]);
  
  const createGroupMutation = useMutation({
    mutationFn: async (data: { name: string; count: number; itemIds: number[] }) => {
      return apiRequest("POST", `/api/jobs/${jobId}/scope-items/repeat-group`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-items"] });
      toast({
        title: "Repeating group created",
        description: `Group "${newGroupName}" with ${newGroupCount} units created successfully.`,
      });
      setIsCreateDialogOpen(false);
      resetForm();
      onGroupCreated?.();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create group",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const updateGroupMutation = useMutation({
    mutationFn: async ({ groupId, count }: { groupId: string; count: number }) => {
      return apiRequest("PATCH", `/api/jobs/${jobId}/scope-items/repeat-group/${groupId}`, { count });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-items"] });
      toast({ title: "Group updated" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update group",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const deleteGroupMutation = useMutation({
    mutationFn: async (groupId: string) => {
      return apiRequest("DELETE", `/api/jobs/${jobId}/scope-items/repeat-group/${groupId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-items"] });
      toast({ title: "Group removed" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to remove group",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const resetForm = () => {
    setNewGroupName("");
    setNewGroupCount(1);
    setSelectedItemIds(new Set());
  };
  
  const toggleItemSelection = (itemId: number) => {
    const newSet = new Set(selectedItemIds);
    if (newSet.has(itemId)) {
      newSet.delete(itemId);
    } else {
      newSet.add(itemId);
    }
    setSelectedItemIds(newSet);
  };
  
  const toggleGroupExpanded = (groupId: string) => {
    const newSet = new Set(expandedGroups);
    if (newSet.has(groupId)) {
      newSet.delete(groupId);
    } else {
      newSet.add(groupId);
    }
    setExpandedGroups(newSet);
  };
  
  const handleCreateGroup = () => {
    if (!newGroupName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter a name for the repeating group.",
        variant: "destructive",
      });
      return;
    }
    if (selectedItemIds.size === 0) {
      toast({
        title: "Select items",
        description: "Please select at least one item to include in the group.",
        variant: "destructive",
      });
      return;
    }
    
    createGroupMutation.mutate({
      name: newGroupName,
      count: newGroupCount,
      itemIds: Array.from(selectedItemIds),
    });
  };
  
  const formatQuantity = (value: number | null | undefined, unit: string | null) => {
    if (value == null) return "-";
    const unitStr = unit || "sqm";
    return `${value.toFixed(2)} ${unitStr}`;
  };
  
  return (
    <div className={cn("flex flex-col h-full", className)}>
      <div className="flex items-center justify-between p-3 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <span className="font-medium text-sm">Repeating Groups</span>
          <Badge variant="secondary" className="text-xs">
            {existingGroups.length}
          </Badge>
        </div>
        
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button 
              size="sm" 
              variant="outline"
              data-testid="button-create-repeat-group"
            >
              <Plus className="h-3 w-3 mr-1" />
              New Group
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg" data-testid="dialog-create-repeat-group">
            <DialogHeader>
              <DialogTitle>Create Repeating Group</DialogTitle>
              <DialogDescription>
                Group identical rooms or units together. The measurements will be multiplied 
                by the unit count for accurate takeoff totals.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="group-name">Group Name</Label>
                  <Input
                    id="group-name"
                    data-testid="input-group-name"
                    placeholder="e.g., Type A Units"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="group-count">Number of Units</Label>
                  <Input
                    id="group-count"
                    data-testid="input-group-count"
                    type="number"
                    min={1}
                    max={999}
                    value={newGroupCount}
                    onChange={(e) => setNewGroupCount(Math.max(1, parseInt(e.target.value) || 1))}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Select Items to Group</Label>
                <div className="text-xs text-muted-foreground mb-2">
                  Selected: {selectedItemIds.size} items
                </div>
                <ScrollArea className="h-48 border rounded-md">
                  <div className="p-2 space-y-1">
                    {ungroupedItems.length === 0 ? (
                      <div className="text-sm text-muted-foreground text-center py-4">
                        No ungrouped items available
                      </div>
                    ) : (
                      ungroupedItems.map((item) => (
                        <div
                          key={item.id}
                          className={cn(
                            "flex items-center gap-2 p-2 rounded-md cursor-pointer hover-elevate",
                            selectedItemIds.has(item.id) && "bg-primary/10"
                          )}
                          onClick={() => toggleItemSelection(item.id)}
                          data-testid={`checkbox-item-${item.id}`}
                        >
                          <Checkbox
                            checked={selectedItemIds.has(item.id)}
                            onCheckedChange={() => toggleItemSelection(item.id)}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">
                              {item.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {item.trade} • {formatQuantity(item.aiQuantity, item.unit)}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
              
              {selectedItemIds.size > 0 && newGroupCount > 1 && (
                <Card className="bg-primary/5 border-primary/20">
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 text-sm">
                      <Calculator className="h-4 w-4 text-primary" />
                      <span className="font-medium">Multiplier Preview:</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      All quantities will be multiplied by {newGroupCount}x for budget/scope calculations
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateGroup}
                disabled={createGroupMutation.isPending}
                data-testid="button-confirm-create-group"
              >
                {createGroupMutation.isPending ? (
                  "Creating..."
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    Create Group
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-2">
          {existingGroups.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Building2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No repeating groups</p>
              <p className="text-xs mt-1">
                Create a group to multiply measurements for identical units
              </p>
            </div>
          ) : (
            existingGroups.map((group) => (
              <Card 
                key={group.id} 
                className="overflow-hidden"
                data-testid={`repeat-group-${group.id}`}
              >
                <div 
                  className="flex items-center gap-2 p-3 cursor-pointer hover-elevate"
                  onClick={() => toggleGroupExpanded(group.id)}
                >
                  {expandedGroups.has(group.id) ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">
                        {group.name}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        ×{group.count}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {group.items.length} items • 
                      {group.totalArea ? ` ${(group.totalArea * group.count).toFixed(1)} sqm total` : ""}
                      {group.totalLinear ? ` ${(group.totalLinear * group.count).toFixed(1)} lm total` : ""}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <Select
                      value={group.count.toString()}
                      onValueChange={(val) => {
                        updateGroupMutation.mutate({
                          groupId: group.id,
                          count: parseInt(val),
                        });
                      }}
                    >
                      <SelectTrigger 
                        className="h-7 w-16"
                        onClick={(e) => e.stopPropagation()}
                        data-testid={`select-group-count-${group.id}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 50].map((n) => (
                          <SelectItem key={n} value={n.toString()}>
                            ×{n}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteGroupMutation.mutate(group.id);
                      }}
                      data-testid={`button-delete-group-${group.id}`}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                
                {expandedGroups.has(group.id) && (
                  <div className="border-t bg-muted/20">
                    {group.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between px-3 py-2 text-sm border-b last:border-b-0"
                      >
                        <div className="flex-1 min-w-0">
                          <span className="truncate">{item.name}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatQuantity(item.aiQuantity, item.unit)} × {group.count} = {" "}
                          <span className="font-medium text-foreground">
                            {formatQuantity((item.aiQuantity || 0) * group.count, item.unit)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
