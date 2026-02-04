import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Folder, 
  HelpCircle, 
  List, 
  Check, 
  Plus, 
  Edit, 
  Trash2, 
  ChevronRight, 
  ChevronDown,
  GripVertical,
  Sparkles,
  Settings,
  Layers,
  X,
  Save,
  Upload,
  Loader2
} from "lucide-react";
import type { ScopeNode, QuoteGroup, ScopeOutput } from "@shared/schema";

const NODE_TYPE_ICONS: Record<string, typeof Folder> = {
  group: Folder,
  decision: HelpCircle,
  choice: List,
  option: Check,
};

const NODE_TYPES = [
  { value: "group", label: "Group (Section)" },
  { value: "decision", label: "Decision (Yes/No)" },
  { value: "choice", label: "Choice (Multi-option)" },
  { value: "option", label: "Option (Single choice)" },
];

const LINE_ITEM_CATEGORIES = [
  { value: "labour_hanging", label: "Labour - Hanging" },
  { value: "labour_trowelling", label: "Labour - Trowelling" },
  { value: "labour", label: "Labour - General" },
  { value: "materials", label: "Materials" },
];

const LINE_ITEM_UNITS = [
  { value: "sqm", label: "Square Metres (sqm)" },
  { value: "lm", label: "Linear Metres (lm)" },
  { value: "hours", label: "Hours" },
  { value: "each", label: "Each" },
];

interface TreeNode extends ScopeNode {
  children: TreeNode[];
  level: number;
}

function buildTree(nodes: ScopeNode[]): TreeNode[] {
  const nodeMap = new Map<number, TreeNode>();
  const rootNodes: TreeNode[] = [];
  
  nodes.forEach(node => {
    nodeMap.set(node.id, { ...node, children: [], level: 0 });
  });
  
  nodes.forEach(node => {
    const treeNode = nodeMap.get(node.id)!;
    if (node.parentId && nodeMap.has(node.parentId)) {
      const parent = nodeMap.get(node.parentId)!;
      treeNode.level = parent.level + 1;
      parent.children.push(treeNode);
    } else {
      rootNodes.push(treeNode);
    }
  });
  
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    nodes.forEach(node => sortNodes(node.children));
  };
  sortNodes(rootNodes);
  
  return rootNodes;
}

function TreeNodeItem({ 
  node, 
  selectedId, 
  onSelect, 
  expandedIds, 
  onToggleExpand,
  quoteGroups 
}: { 
  node: TreeNode; 
  selectedId: number | null; 
  onSelect: (id: number) => void;
  expandedIds: Set<number>;
  onToggleExpand: (id: number) => void;
  quoteGroups: QuoteGroup[];
}) {
  const IconComponent = NODE_TYPE_ICONS[node.nodeType] || Folder;
  const hasChildren = node.children.length > 0;
  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;
  const quoteGroup = quoteGroups.find(g => g.id === node.quoteGroupId);
  
  return (
    <div className="select-none">
      <div 
        className={`flex items-center gap-1 py-1.5 px-2 rounded-md cursor-pointer transition-colors ${
          isSelected ? 'bg-accent' : 'hover-elevate'
        }`}
        style={{ paddingLeft: `${node.level * 20 + 8}px` }}
        onClick={() => onSelect(node.id)}
        data-testid={`tree-node-${node.id}`}
      >
        <div className="flex items-center gap-1 flex-1 min-w-0">
          <GripVertical className="h-3 w-3 text-muted-foreground opacity-50 flex-shrink-0" />
          
          {hasChildren ? (
            <button 
              className="p-0.5 rounded hover-elevate"
              onClick={(e) => { e.stopPropagation(); onToggleExpand(node.id); }}
              data-testid={`toggle-expand-${node.id}`}
            >
              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
          ) : (
            <div className="w-4" />
          )}
          
          <IconComponent className={`h-4 w-4 flex-shrink-0 ${!node.isActive ? 'opacity-50' : ''}`} />
          
          <span className={`text-sm truncate ${!node.isActive ? 'opacity-50 line-through' : ''}`}>
            {node.label}
          </span>
          
          {quoteGroup && (
            <Badge variant="secondary" className="ml-auto text-xs flex-shrink-0">
              {quoteGroup.name}
            </Badge>
          )}
        </div>
      </div>
      
      {hasChildren && isExpanded && (
        <div>
          {node.children.map(child => (
            <TreeNodeItem
              key={child.id}
              node={child}
              selectedId={selectedId}
              onSelect={onSelect}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              quoteGroups={quoteGroups}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function QuoteGroupsPanel({ 
  groups, 
  isLoading,
  onAdd,
  onEdit,
  onDelete 
}: {
  groups: QuoteGroup[];
  isLoading: boolean;
  onAdd: () => void;
  onEdit: (group: QuoteGroup) => void;
  onDelete: (group: QuoteGroup) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  
  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer flex flex-row items-center justify-between gap-2 py-3">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              <CardTitle className="text-sm">Quote Groups</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{groups.length}</Badge>
              {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <div className="space-y-2">
                {groups.map(group => (
                  <div key={group.id} className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate">{group.name}</div>
                      {group.description && (
                        <div className="text-xs text-muted-foreground truncate">{group.description}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button 
                        size="icon" 
                        variant="ghost"
                        onClick={() => onEdit(group)}
                        data-testid={`edit-group-${group.id}`}
                      >
                        <Edit className="h-3 w-3" />
                      </Button>
                      <Button 
                        size="icon" 
                        variant="ghost"
                        onClick={() => onDelete(group)}
                        data-testid={`delete-group-${group.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
                <Button variant="outline" className="w-full" onClick={onAdd} data-testid="button-add-group">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Quote Group
                </Button>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

function NodeEditor({
  node,
  quoteGroups,
  onSave,
  onAddChild,
  onDelete,
  isSaving,
}: {
  node: ScopeNode | null;
  quoteGroups: QuoteGroup[];
  onSave: (data: Partial<ScopeNode>) => void;
  onAddChild: () => void;
  onDelete: () => void;
  isSaving: boolean;
}) {
  const [formData, setFormData] = useState({
    label: "",
    description: "",
    nodeType: "group",
    quoteGroupId: null as number | null,
    lineItemCategory: null as string | null,
    sortOrder: 0,
    isActive: true,
  });
  
  useEffect(() => {
    if (node) {
      setFormData({
        label: node.label || "",
        description: node.description || "",
        nodeType: node.nodeType || "group",
        quoteGroupId: node.quoteGroupId,
        lineItemCategory: node.lineItemCategory,
        sortOrder: node.sortOrder || 0,
        isActive: node.isActive ?? true,
      });
    }
  }, [node]);
  
  if (!node) {
    return (
      <Card className="h-full flex items-center justify-center">
        <div className="text-center text-muted-foreground p-6">
          <Layers className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Select a node to edit</p>
          <p className="text-sm">or add a new root node</p>
        </div>
      </Card>
    );
  }
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      label: formData.label,
      description: formData.description || null,
      nodeType: formData.nodeType,
      quoteGroupId: formData.quoteGroupId,
      lineItemCategory: formData.lineItemCategory,
      sortOrder: formData.sortOrder,
      isActive: formData.isActive,
    });
  };
  
  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle className="text-sm">Edit Node</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="label">Label</Label>
            <Input
              id="label"
              value={formData.label}
              onChange={(e) => setFormData(prev => ({ ...prev, label: e.target.value }))}
              placeholder="Node label"
              data-testid="input-node-label"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Optional description"
              rows={2}
              data-testid="input-node-description"
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Node Type</Label>
              <Select 
                value={formData.nodeType} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, nodeType: value }))}
              >
                <SelectTrigger data-testid="select-node-type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {NODE_TYPES.map(type => (
                    <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Quote Group</Label>
              <Select 
                value={formData.quoteGroupId?.toString() || "none"} 
                onValueChange={(value) => setFormData(prev => ({ 
                  ...prev, 
                  quoteGroupId: value === "none" ? null : parseInt(value) 
                }))}
              >
                <SelectTrigger data-testid="select-quote-group">
                  <SelectValue placeholder="Select group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {quoteGroups.map(group => (
                    <SelectItem key={group.id} value={group.id.toString()}>{group.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Line Item Category</Label>
              <Select 
                value={formData.lineItemCategory || "none"} 
                onValueChange={(value) => setFormData(prev => ({ 
                  ...prev, 
                  lineItemCategory: value === "none" ? null : value 
                }))}
              >
                <SelectTrigger data-testid="select-line-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {LINE_ITEM_CATEGORIES.map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="sortOrder">Sort Order</Label>
              <Input
                id="sortOrder"
                type="number"
                value={formData.sortOrder}
                onChange={(e) => setFormData(prev => ({ ...prev, sortOrder: parseInt(e.target.value) || 0 }))}
                data-testid="input-sort-order"
              />
            </div>
          </div>
          
          <div className="flex items-center justify-between">
            <Label htmlFor="isActive">Active</Label>
            <Switch
              id="isActive"
              checked={formData.isActive}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isActive: checked }))}
              data-testid="switch-is-active"
            />
          </div>
          
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={isSaving} className="flex-1" data-testid="button-save-node">
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? "Saving..." : "Save"}
            </Button>
            <Button type="button" variant="outline" onClick={onAddChild} data-testid="button-add-child">
              <Plus className="h-4 w-4 mr-2" />
              Add Child
            </Button>
          </div>
          
          <Button 
            type="button" 
            variant="destructive" 
            className="w-full"
            onClick={onDelete}
            data-testid="button-delete-node"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Node
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ScopeOutputsEditor({
  nodeId,
  outputs,
  isLoading,
  onAdd,
  onUpdate,
  onDelete,
  onGenerateAI,
  isGenerating,
}: {
  nodeId: number;
  outputs: ScopeOutput[];
  isLoading: boolean;
  onAdd: () => void;
  onUpdate: (id: number, data: Partial<ScopeOutput>) => void;
  onDelete: (id: number) => void;
  onGenerateAI: () => void;
  isGenerating: boolean;
}) {
  return (
    <Card className="mt-4">
      <CardHeader className="py-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm">Scope Outputs</CardTitle>
          <div className="flex gap-2">
            <Button 
              size="sm" 
              variant="outline" 
              onClick={onGenerateAI}
              disabled={isGenerating}
              data-testid="button-generate-ai"
            >
              <Sparkles className="h-3 w-3 mr-1" />
              {isGenerating ? "Generating..." : "Generate with AI"}
            </Button>
            <Button size="sm" variant="outline" onClick={onAdd} data-testid="button-add-output">
              <Plus className="h-3 w-3 mr-1" />
              Add Output
            </Button>
          </div>
        </div>
        <CardDescription className="text-xs">
          Variables: {"{material}"}, {"{substrate}"}, {"{finish}"}, {"{area}"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-20 w-full" />
          </div>
        ) : outputs.length === 0 ? (
          <div className="text-center text-muted-foreground py-4 text-sm">
            No outputs defined for this node
          </div>
        ) : (
          <div className="space-y-4">
            {outputs.map(output => (
              <OutputItem 
                key={output.id} 
                output={output} 
                onUpdate={onUpdate}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function OutputItem({
  output,
  onUpdate,
  onDelete,
}: {
  output: ScopeOutput;
  onUpdate: (id: number, data: Partial<ScopeOutput>) => void;
  onDelete: (id: number) => void;
}) {
  const [localData, setLocalData] = useState({
    templateText: output.templateText,
    lineItemCategory: output.lineItemCategory || "",
    lineItemUnit: output.lineItemUnit || "",
    defaultUnitPrice: output.defaultUnitPrice?.toString() || "",
  });
  
  const [isDirty, setIsDirty] = useState(false);
  
  useEffect(() => {
    setLocalData({
      templateText: output.templateText,
      lineItemCategory: output.lineItemCategory || "",
      lineItemUnit: output.lineItemUnit || "",
      defaultUnitPrice: output.defaultUnitPrice?.toString() || "",
    });
    setIsDirty(false);
  }, [output]);
  
  const handleSave = () => {
    onUpdate(output.id, {
      templateText: localData.templateText,
      lineItemCategory: localData.lineItemCategory || null,
      lineItemUnit: localData.lineItemUnit || null,
      defaultUnitPrice: localData.defaultUnitPrice ? parseFloat(localData.defaultUnitPrice) : null,
    });
    setIsDirty(false);
  };
  
  const handleChange = (field: string, value: string) => {
    setLocalData(prev => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };
  
  return (
    <div className="p-3 rounded-md border space-y-3" data-testid={`output-item-${output.id}`}>
      <div className="space-y-2">
        <Textarea
          value={localData.templateText}
          onChange={(e) => handleChange("templateText", e.target.value)}
          placeholder="Template text with {variables}"
          rows={2}
          className="text-sm"
          data-testid={`output-template-${output.id}`}
        />
      </div>
      
      <div className="grid grid-cols-3 gap-2">
        <Select 
          value={localData.lineItemCategory || "none"} 
          onValueChange={(value) => handleChange("lineItemCategory", value === "none" ? "" : value)}
        >
          <SelectTrigger className="text-xs" data-testid={`output-category-${output.id}`}>
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            {LINE_ITEM_CATEGORIES.map(cat => (
              <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        <Select 
          value={localData.lineItemUnit || "none"} 
          onValueChange={(value) => handleChange("lineItemUnit", value === "none" ? "" : value)}
        >
          <SelectTrigger className="text-xs" data-testid={`output-unit-${output.id}`}>
            <SelectValue placeholder="Unit" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            {LINE_ITEM_UNITS.map(unit => (
              <SelectItem key={unit.value} value={unit.value}>{unit.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        <Input
          type="number"
          step="0.01"
          value={localData.defaultUnitPrice}
          onChange={(e) => handleChange("defaultUnitPrice", e.target.value)}
          placeholder="Unit price"
          className="text-xs"
          data-testid={`output-price-${output.id}`}
        />
      </div>
      
      <div className="flex justify-between">
        {output.isAiGenerated && (
          <Badge variant="secondary" className="text-xs">
            <Sparkles className="h-3 w-3 mr-1" />
            AI Generated
          </Badge>
        )}
        <div className="flex gap-2 ml-auto">
          {isDirty && (
            <Button size="sm" variant="default" onClick={handleSave} data-testid={`save-output-${output.id}`}>
              Save
            </Button>
          )}
          <Button 
            size="sm" 
            variant="ghost"
            onClick={() => onDelete(output.id)}
            data-testid={`delete-output-${output.id}`}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ScopeBuilderPage() {
  const { toast } = useToast();
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<QuoteGroup | null>(null);
  const [groupForm, setGroupForm] = useState({ name: "", description: "", sortOrder: 0 });
  
  const [deleteNodeDialogOpen, setDeleteNodeDialogOpen] = useState(false);
  const [deleteGroupDialogOpen, setDeleteGroupDialogOpen] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<QuoteGroup | null>(null);
  
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  
  const { data: quoteGroups = [], isLoading: groupsLoading } = useQuery<QuoteGroup[]>({
    queryKey: ["/api/quote-groups"],
  });
  
  const { data: scopeNodes = [], isLoading: nodesLoading } = useQuery<ScopeNode[]>({
    queryKey: ["/api/scope-nodes"],
  });
  
  const { data: outputs = [], isLoading: outputsLoading } = useQuery<ScopeOutput[]>({
    queryKey: ["/api/scope-nodes", selectedNodeId, "outputs"],
    enabled: !!selectedNodeId,
  });
  
  const treeNodes = useMemo(() => buildTree(scopeNodes), [scopeNodes]);
  const selectedNode = scopeNodes.find(n => n.id === selectedNodeId) || null;
  
  const toggleExpand = (id: number) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  
  const createGroupMutation = useMutation({
    mutationFn: async (data: { name: string; description?: string; sortOrder?: number }) => {
      const res = await apiRequest("POST", "/api/quote-groups", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-groups"] });
      toast({ title: "Quote group created" });
      setGroupDialogOpen(false);
      resetGroupForm();
    },
    onError: () => {
      toast({ title: "Failed to create quote group", variant: "destructive" });
    },
  });
  
  const updateGroupMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<QuoteGroup> }) => {
      const res = await apiRequest("PUT", `/api/quote-groups/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-groups"] });
      toast({ title: "Quote group updated" });
      setGroupDialogOpen(false);
      resetGroupForm();
    },
    onError: () => {
      toast({ title: "Failed to update quote group", variant: "destructive" });
    },
  });
  
  const deleteGroupMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/quote-groups/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-groups"] });
      toast({ title: "Quote group deleted" });
      setDeleteGroupDialogOpen(false);
      setGroupToDelete(null);
    },
    onError: () => {
      toast({ title: "Failed to delete quote group", variant: "destructive" });
    },
  });
  
  const createNodeMutation = useMutation({
    mutationFn: async (data: Partial<ScopeNode>): Promise<ScopeNode> => {
      const res = await apiRequest("POST", "/api/scope-nodes", data);
      return res.json();
    },
    onSuccess: (newNode: ScopeNode) => {
      queryClient.invalidateQueries({ queryKey: ["/api/scope-nodes"] });
      toast({ title: "Node created" });
      setSelectedNodeId(newNode.id);
    },
    onError: () => {
      toast({ title: "Failed to create node", variant: "destructive" });
    },
  });
  
  const updateNodeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<ScopeNode> }) => {
      const res = await apiRequest("PUT", `/api/scope-nodes/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scope-nodes"] });
      toast({ title: "Node updated" });
    },
    onError: () => {
      toast({ title: "Failed to update node", variant: "destructive" });
    },
  });
  
  const deleteNodeMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/scope-nodes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scope-nodes"] });
      toast({ title: "Node deleted" });
      setSelectedNodeId(null);
      setDeleteNodeDialogOpen(false);
    },
    onError: () => {
      toast({ title: "Failed to delete node", variant: "destructive" });
    },
  });
  
  const createOutputMutation = useMutation({
    mutationFn: async (nodeId: number) => {
      const res = await apiRequest("POST", `/api/scope-nodes/${nodeId}/outputs`, { templateText: "New output template" });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scope-nodes", selectedNodeId, "outputs"] });
      toast({ title: "Output added" });
    },
    onError: () => {
      toast({ title: "Failed to add output", variant: "destructive" });
    },
  });
  
  const updateOutputMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<ScopeOutput> }) => {
      const res = await apiRequest("PUT", `/api/scope-outputs/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scope-nodes", selectedNodeId, "outputs"] });
      toast({ title: "Output updated" });
    },
    onError: () => {
      toast({ title: "Failed to update output", variant: "destructive" });
    },
  });
  
  const deleteOutputMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/scope-outputs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scope-nodes", selectedNodeId, "outputs"] });
      toast({ title: "Output deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete output", variant: "destructive" });
    },
  });
  
  const generateTextMutation = useMutation({
    mutationFn: async (): Promise<{ text: string }> => {
      if (!selectedNodeId) throw new Error("No node selected");
      const response = await apiRequest("POST", "/api/scope/generate-text", { nodeIds: [selectedNodeId] });
      return response.json();
    },
    onSuccess: async (result: { text: string }) => {
      if (selectedNodeId && result.text) {
        await createOutputMutation.mutateAsync(selectedNodeId);
        toast({ title: "AI text generated", description: "A new output has been created with the generated text" });
      }
    },
    onError: () => {
      toast({ title: "Failed to generate text", variant: "destructive" });
    },
  });
  
  const resetGroupForm = () => {
    setEditingGroup(null);
    setGroupForm({ name: "", description: "", sortOrder: 0 });
  };
  
  const handleAddGroup = () => {
    resetGroupForm();
    setGroupDialogOpen(true);
  };
  
  const handleEditGroup = (group: QuoteGroup) => {
    setEditingGroup(group);
    setGroupForm({ 
      name: group.name, 
      description: group.description || "", 
      sortOrder: group.sortOrder || 0 
    });
    setGroupDialogOpen(true);
  };
  
  const handleDeleteGroup = (group: QuoteGroup) => {
    setGroupToDelete(group);
    setDeleteGroupDialogOpen(true);
  };
  
  const handleGroupSubmit = () => {
    if (!groupForm.name.trim()) return;
    
    if (editingGroup) {
      updateGroupMutation.mutate({ id: editingGroup.id, data: groupForm });
    } else {
      createGroupMutation.mutate(groupForm);
    }
  };
  
  const handleAddRootNode = () => {
    createNodeMutation.mutate({
      label: "New Root Node",
      nodeType: "group",
      parentId: null,
      sortOrder: treeNodes.length,
      isActive: true,
    });
  };
  
  const handleAddChildNode = () => {
    if (!selectedNodeId) return;
    createNodeMutation.mutate({
      label: "New Child Node",
      nodeType: "option",
      parentId: selectedNodeId,
      sortOrder: 0,
      isActive: true,
    });
    setExpandedIds(prev => new Set(prev).add(selectedNodeId));
  };
  
  const handleSaveNode = (data: Partial<ScopeNode>) => {
    if (!selectedNodeId) return;
    updateNodeMutation.mutate({ id: selectedNodeId, data });
  };
  
  const handleDeleteNode = () => {
    if (!selectedNodeId) return;
    deleteNodeMutation.mutate(selectedNodeId);
  };

  const handleImport = async () => {
    if (!importText.trim()) {
      toast({ title: "No content", description: "Please paste your scope data to import", variant: "destructive" });
      return;
    }

    setIsImporting(true);
    try {
      const response = await apiRequest("POST", "/api/scope-nodes/import", {
        content: importText,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Import failed");
      }

      const result = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/scope-nodes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quote-groups"] });
      
      setImportDialogOpen(false);
      setImportText("");
      toast({ 
        title: "Import successful", 
        description: `Imported ${result.nodesCreated || 0} nodes and ${result.groupsCreated || 0} groups` 
      });
    } catch (error) {
      console.error("Import error:", error);
      toast({ 
        title: "Import failed", 
        description: error instanceof Error ? error.message : "Could not import scope data", 
        variant: "destructive" 
      });
    } finally {
      setIsImporting(false);
    }
  };
  
  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold">Scope Builder</h1>
          <p className="text-sm text-muted-foreground">Configure scope of works decision tree</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setImportDialogOpen(true)} data-testid="button-import-scope">
            <Upload className="h-4 w-4 mr-2" />
            Import
          </Button>
          <Button onClick={handleAddRootNode} data-testid="button-add-root-node">
            <Plus className="h-4 w-4 mr-2" />
            Add Root Node
          </Button>
        </div>
      </div>
      
      <QuoteGroupsPanel
        groups={quoteGroups}
        isLoading={groupsLoading}
        onAdd={handleAddGroup}
        onEdit={handleEditGroup}
        onDelete={handleDeleteGroup}
      />
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Scope Tree</CardTitle>
            <CardDescription className="text-xs">Click to select, drag to reorder</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[600px] overflow-y-auto">
            {nodesLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : treeNodes.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <Layers className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No nodes yet</p>
                <p className="text-sm">Add a root node to get started</p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {treeNodes.map(node => (
                  <TreeNodeItem
                    key={node.id}
                    node={node}
                    selectedId={selectedNodeId}
                    onSelect={setSelectedNodeId}
                    expandedIds={expandedIds}
                    onToggleExpand={toggleExpand}
                    quoteGroups={quoteGroups}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        
        <div>
          <NodeEditor
            node={selectedNode}
            quoteGroups={quoteGroups}
            onSave={handleSaveNode}
            onAddChild={handleAddChildNode}
            onDelete={() => setDeleteNodeDialogOpen(true)}
            isSaving={updateNodeMutation.isPending}
          />
          
          {selectedNodeId && (
            <ScopeOutputsEditor
              nodeId={selectedNodeId}
              outputs={outputs}
              isLoading={outputsLoading}
              onAdd={() => createOutputMutation.mutate(selectedNodeId)}
              onUpdate={(id, data) => updateOutputMutation.mutate({ id, data })}
              onDelete={(id) => deleteOutputMutation.mutate(id)}
              onGenerateAI={() => generateTextMutation.mutate()}
              isGenerating={generateTextMutation.isPending}
            />
          )}
        </div>
      </div>
      
      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingGroup ? "Edit Quote Group" : "Add Quote Group"}</DialogTitle>
            <DialogDescription>
              Quote groups organize items in the scope (e.g., Framing, Insulation, Plastering)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="group-name">Name</Label>
              <Input
                id="group-name"
                value={groupForm.name}
                onChange={(e) => setGroupForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Plastering"
                data-testid="input-group-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="group-description">Description</Label>
              <Textarea
                id="group-description"
                value={groupForm.description}
                onChange={(e) => setGroupForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Optional description"
                rows={2}
                data-testid="input-group-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="group-sort">Sort Order</Label>
              <Input
                id="group-sort"
                type="number"
                value={groupForm.sortOrder}
                onChange={(e) => setGroupForm(prev => ({ ...prev, sortOrder: parseInt(e.target.value) || 0 }))}
                data-testid="input-group-sort"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGroupDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleGroupSubmit}
              disabled={!groupForm.name.trim() || createGroupMutation.isPending || updateGroupMutation.isPending}
              data-testid="button-save-group"
            >
              {editingGroup ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={deleteGroupDialogOpen} onOpenChange={setDeleteGroupDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Quote Group?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{groupToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => groupToDelete && deleteGroupMutation.mutate(groupToDelete.id)}
              className="bg-destructive text-destructive-foreground"
              data-testid="confirm-delete-group"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <AlertDialog open={deleteNodeDialogOpen} onOpenChange={setDeleteNodeDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Node?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedNode?.label}"? This will also delete all child nodes and outputs. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteNode}
              className="bg-destructive text-destructive-foreground"
              data-testid="confirm-delete-node"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-2xl" data-testid="dialog-import-scope">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Import Scope Data
            </DialogTitle>
            <DialogDescription>
              Paste your scope structure below. Use AI to analyze a description, or paste JSON data directly.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="import-text">Scope Description or JSON</Label>
              <Textarea
                id="import-text"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={`Describe your scope structure, or paste JSON like:
{
  "groups": [
    { "name": "Framing/Battens", "description": "Steel framing work" }
  ],
  "nodes": [
    { "label": "External Ceilings", "type": "group", "children": [
      { "label": "WR/VILLA Board?", "type": "decision" }
    ]}
  ]
}`}
                rows={12}
                className="font-mono text-sm"
                data-testid="textarea-import-content"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              AI will analyze your input and create the appropriate scope tree structure automatically.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setImportDialogOpen(false)} disabled={isImporting}>
              Cancel
            </Button>
            <Button onClick={handleImport} disabled={isImporting || !importText.trim()} data-testid="button-run-import">
              {isImporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Import with AI
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
