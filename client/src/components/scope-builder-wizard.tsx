import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Save,
  Sparkles,
  FileText,
  Loader2,
  Check,
  Plus,
  Layers,
} from "lucide-react";
import type { ScopeNode, QuoteGroup, ScopeOutput, QuoteScopeSelection } from "@shared/schema";

interface AiSuggestedItem {
  label: string;
  category?: string;
  confidence?: number;
}

interface ScopeBuilderWizardProps {
  quoteId: number;
  quoteContext?: {
    jobName?: string;
    address?: string;
    customerName?: string;
  };
  onComplete?: (scopeText: string, lineItems: Array<{ category: string; description: string }>) => void;
  aiSuggestedItems?: AiSuggestedItem[];
}

interface TreeNode extends ScopeNode {
  children: TreeNode[];
  level: number;
  outputs?: ScopeOutput[];
}

interface SelectionState {
  selected: boolean;
  optionId?: number;
}

function buildTree(nodes: ScopeNode[]): TreeNode[] {
  const nodeMap = new Map<number, TreeNode>();
  const rootNodes: TreeNode[] = [];

  nodes.forEach((node) => {
    nodeMap.set(node.id, { ...node, children: [], level: 0 });
  });

  nodes.forEach((node) => {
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
    nodes.forEach((node) => sortNodes(node.children));
  };
  sortNodes(rootNodes);

  return rootNodes;
}

const expandVariants = {
  collapsed: { 
    height: 0, 
    opacity: 0,
    transition: { duration: 0.2, ease: "easeInOut" }
  },
  expanded: { 
    height: "auto", 
    opacity: 1,
    transition: { duration: 0.2, ease: "easeInOut" }
  },
};

function CheckboxTreeNode({
  node,
  selections,
  onToggleSelection,
  onSelectOption,
  expandedGroups,
  onToggleGroup,
  quoteGroups,
  aiSuggestedNodeIds,
}: {
  node: TreeNode;
  selections: Map<number, SelectionState>;
  onToggleSelection: (nodeId: number) => void;
  onSelectOption: (parentId: number, optionId: number) => void;
  expandedGroups: Set<number>;
  onToggleGroup: (groupId: number) => void;
  quoteGroups: QuoteGroup[];
  aiSuggestedNodeIds: Set<number>;
}) {
  const isAiSuggested = aiSuggestedNodeIds.has(node.id);
  const isSelected = selections.get(node.id)?.selected || false;
  const selectedOptionId = selections.get(node.id)?.optionId;
  const hasChildren = node.children.length > 0;
  const isExpanded = expandedGroups.has(node.id);
  const quoteGroup = quoteGroups.find((g) => g.id === node.quoteGroupId);

  const shouldShowChildren = useMemo(() => {
    if (node.nodeType === "group") {
      return isExpanded;
    }
    if (node.nodeType === "decision") {
      return isSelected;
    }
    if (node.nodeType === "choice") {
      return isSelected;
    }
    if (node.nodeType === "option") {
      const parentSelection = node.parentId ? selections.get(node.parentId) : null;
      return parentSelection?.optionId === node.id;
    }
    return isSelected;
  }, [node, isSelected, isExpanded, selections]);

  const renderNodeControl = () => {
    if (node.nodeType === "group") {
      return (
        <button
          className="flex items-center gap-2 w-full text-left py-2 px-3 rounded-md hover-elevate"
          onClick={() => onToggleGroup(node.id)}
          data-testid={`toggle-group-${node.id}`}
        >
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          )}
          <Layers className="h-4 w-4 text-primary flex-shrink-0" />
          <span className="font-medium text-sm">{node.label}</span>
          {quoteGroup && (
            <Badge variant="secondary" className="ml-auto text-xs">
              {quoteGroup.name}
            </Badge>
          )}
        </button>
      );
    }

    if (node.nodeType === "decision" || node.nodeType === "choice") {
      return (
        <div className="flex items-center gap-3 py-2 px-3">
          <Checkbox
            id={`checkbox-${node.id}`}
            checked={isSelected}
            onCheckedChange={() => onToggleSelection(node.id)}
            data-testid={`checkbox-node-${node.id}`}
          />
          <Label
            htmlFor={`checkbox-${node.id}`}
            className="text-sm cursor-pointer flex-1 flex items-center gap-2"
          >
            {node.label}
            {isAiSuggested && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                AI
              </Badge>
            )}
          </Label>
          {node.description && (
            <span className="text-xs text-muted-foreground">{node.description}</span>
          )}
        </div>
      );
    }

    if (node.nodeType === "option") {
      return (
        <div className="flex items-center gap-3 py-1.5 px-3">
          <RadioGroupItem
            value={String(node.id)}
            id={`radio-${node.id}`}
            data-testid={`radio-option-${node.id}`}
          />
          <Label
            htmlFor={`radio-${node.id}`}
            className="text-sm cursor-pointer flex-1 flex items-center gap-2"
          >
            {node.label}
            {isAiSuggested && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                AI
              </Badge>
            )}
          </Label>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-3 py-2 px-3">
        <Checkbox
          id={`checkbox-${node.id}`}
          checked={isSelected}
          onCheckedChange={() => onToggleSelection(node.id)}
          data-testid={`checkbox-node-${node.id}`}
        />
        <Label
          htmlFor={`checkbox-${node.id}`}
          className="text-sm cursor-pointer flex items-center gap-2"
        >
          {node.label}
          {isAiSuggested && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              <Sparkles className="h-2.5 w-2.5 mr-0.5" />
              AI
            </Badge>
          )}
        </Label>
      </div>
    );
  };

  const renderChildren = () => {
    if (!hasChildren) return null;

    const optionChildren = node.children.filter((c) => c.nodeType === "option");
    const otherChildren = node.children.filter((c) => c.nodeType !== "option");

    return (
      <AnimatePresence>
        {shouldShowChildren && (
          <motion.div
            initial="collapsed"
            animate="expanded"
            exit="collapsed"
            variants={expandVariants}
            className="overflow-hidden"
          >
            <div
              className="border-l-2 border-muted ml-4"
              style={{ paddingLeft: `${8}px` }}
            >
              {optionChildren.length > 0 && (
                <RadioGroup
                  value={selectedOptionId ? String(selectedOptionId) : undefined}
                  onValueChange={(value) => {
                    if (node.parentId) {
                      onSelectOption(node.parentId, parseInt(value));
                    } else {
                      onSelectOption(node.id, parseInt(value));
                    }
                  }}
                  className="pl-2 py-1"
                >
                  {optionChildren.map((child) => (
                    <CheckboxTreeNode
                      key={child.id}
                      node={child}
                      selections={selections}
                      onToggleSelection={onToggleSelection}
                      onSelectOption={onSelectOption}
                      expandedGroups={expandedGroups}
                      onToggleGroup={onToggleGroup}
                      quoteGroups={quoteGroups}
                      aiSuggestedNodeIds={aiSuggestedNodeIds}
                    />
                  ))}
                </RadioGroup>
              )}
              {otherChildren.map((child) => (
                <CheckboxTreeNode
                  key={child.id}
                  node={child}
                  selections={selections}
                  onToggleSelection={onToggleSelection}
                  onSelectOption={onSelectOption}
                  expandedGroups={expandedGroups}
                  onToggleGroup={onToggleGroup}
                  quoteGroups={quoteGroups}
                  aiSuggestedNodeIds={aiSuggestedNodeIds}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  if (!node.isActive) return null;

  return (
    <div className="select-none">
      {renderNodeControl()}
      {renderChildren()}
    </div>
  );
}

function normalizeLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchAiSuggestionToNode(
  suggestion: AiSuggestedItem,
  node: ScopeNode
): boolean {
  // Check minimum confidence threshold
  if (suggestion.confidence !== undefined && suggestion.confidence < 0.7) {
    return false;
  }

  const normalizedSuggestion = normalizeLabel(suggestion.label);
  const normalizedNodeLabel = normalizeLabel(node.label);

  // First, require exact normalized label match
  if (normalizedNodeLabel === normalizedSuggestion) {
    return true;
  }

  // For non-exact matches, require at least 3 words in suggestion and 50%+ words match
  const suggestionWords = normalizedSuggestion.split(' ').filter(w => w.length > 2);
  const nodeWords = normalizedNodeLabel.split(' ').filter(w => w.length > 2);

  // Only consider matches where suggestion has at least 3 words
  if (suggestionWords.length < 3) {
    return false;
  }

  // Calculate percentage of words that match
  const matchingWords = suggestionWords.filter(sw =>
    nodeWords.some(nw => nw.includes(sw) || sw.includes(nw))
  );

  const matchPercentage = matchingWords.length / suggestionWords.length;

  // Require 50%+ words to match
  if (matchPercentage >= 0.5) {
    return true;
  }

  return false;
}

export function ScopeBuilderWizard({
  quoteId,
  quoteContext,
  onComplete,
  aiSuggestedItems,
}: ScopeBuilderWizardProps) {
  const { toast } = useToast();
  const [selections, setSelections] = useState<Map<number, SelectionState>>(new Map());
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set());
  const [aiSuggestedNodeIds, setAiSuggestedNodeIds] = useState<Set<number>>(new Set());
  const [hasAppliedAiSuggestions, setHasAppliedAiSuggestions] = useState(false);
  const [generatedText, setGeneratedText] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const { data: scopeNodes, isLoading: loadingNodes } = useQuery<ScopeNode[]>({
    queryKey: ["/api/scope-nodes"],
  });

  const { data: quoteGroups, isLoading: loadingGroups } = useQuery<QuoteGroup[]>({
    queryKey: ["/api/quote-groups"],
  });

  const { data: existingSelections, isLoading: loadingSelections } = useQuery<QuoteScopeSelection[]>({
    queryKey: ["/api/quotes", quoteId, "scope-selections"],
    enabled: !!quoteId,
  });

  const { data: scopeOutputs } = useQuery<Record<number, ScopeOutput[]>>({
    queryKey: ["/api/scope-outputs-all"],
    queryFn: async () => {
      if (!scopeNodes) return {};
      const outputsMap: Record<number, ScopeOutput[]> = {};
      await Promise.all(
        scopeNodes.map(async (node) => {
          try {
            const response = await fetch(`/api/scope-nodes/${node.id}/outputs`);
            if (response.ok) {
              const outputs = await response.json();
              if (outputs.length > 0) {
                outputsMap[node.id] = outputs;
              }
            }
          } catch {
          }
        })
      );
      return outputsMap;
    },
    enabled: !!scopeNodes && scopeNodes.length > 0,
  });

  useEffect(() => {
    if (existingSelections && existingSelections.length > 0) {
      const newSelections = new Map<number, SelectionState>();
      existingSelections.forEach((sel) => {
        newSelections.set(sel.nodeId, {
          selected: sel.isSelected ?? true,
          optionId: sel.selectedOptionId ?? undefined,
        });
      });
      setSelections(newSelections);
    }
  }, [existingSelections]);

  useEffect(() => {
    if (scopeNodes) {
      const groups = scopeNodes.filter((n) => n.nodeType === "group" && n.isActive);
      setExpandedGroups(new Set(groups.map((g) => g.id)));
    }
  }, [scopeNodes]);

  useEffect(() => {
    if (
      !hasAppliedAiSuggestions &&
      scopeNodes &&
      scopeNodes.length > 0 &&
      aiSuggestedItems &&
      aiSuggestedItems.length > 0 &&
      !loadingSelections &&
      (!existingSelections || existingSelections.length === 0)
    ) {
      const matchedNodeIds = new Set<number>();
      const newSelections = new Map<number, SelectionState>();

      for (const suggestion of aiSuggestedItems) {
        for (const node of scopeNodes) {
          if (!node.isActive) continue;
          if (node.nodeType === 'group') continue;
          
          if (matchAiSuggestionToNode(suggestion, node)) {
            matchedNodeIds.add(node.id);
            newSelections.set(node.id, { selected: true });
          }
        }
      }

      if (matchedNodeIds.size > 0) {
        setAiSuggestedNodeIds(matchedNodeIds);
        setSelections(newSelections);
        setHasAppliedAiSuggestions(true);
        
        toast({
          title: "AI Suggestions Applied",
          description: `${matchedNodeIds.size} scope items pre-selected based on plan analysis.`,
        });
      }
    }
  }, [scopeNodes, aiSuggestedItems, existingSelections, loadingSelections, hasAppliedAiSuggestions, toast]);

  const tree = useMemo(() => {
    if (!scopeNodes) return [];
    return buildTree(scopeNodes.filter((n) => n.isActive));
  }, [scopeNodes]);

  const groupedTree = useMemo(() => {
    if (!quoteGroups || !tree) return new Map<number | null, TreeNode[]>();
    
    const grouped = new Map<number | null, TreeNode[]>();
    tree.forEach((node) => {
      const groupId = node.quoteGroupId;
      if (!grouped.has(groupId)) {
        grouped.set(groupId, []);
      }
      grouped.get(groupId)!.push(node);
    });
    return grouped;
  }, [quoteGroups, tree]);

  const handleToggleSelection = useCallback((nodeId: number) => {
    setSelections((prev) => {
      const newSelections = new Map(prev);
      const current = newSelections.get(nodeId);
      if (current?.selected) {
        newSelections.delete(nodeId);
      } else {
        newSelections.set(nodeId, { selected: true });
      }
      return newSelections;
    });
  }, []);

  const handleSelectOption = useCallback((parentId: number, optionId: number) => {
    setSelections((prev) => {
      const newSelections = new Map(prev);
      newSelections.set(parentId, { selected: true, optionId });
      return newSelections;
    });
  }, []);

  const handleToggleGroup = useCallback((groupId: number) => {
    setExpandedGroups((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  }, []);

  const selectedNodes = useMemo(() => {
    if (!scopeNodes) return [];
    return scopeNodes.filter((node) => selections.get(node.id)?.selected);
  }, [scopeNodes, selections]);

  const scopePreviewText = useMemo(() => {
    if (!scopeNodes || !quoteGroups || !scopeOutputs) return "";

    const lines: string[] = [];
    const groupedNodes = new Map<number | null, ScopeNode[]>();

    selectedNodes.forEach((node) => {
      const groupId = node.quoteGroupId;
      if (!groupedNodes.has(groupId)) {
        groupedNodes.set(groupId, []);
      }
      groupedNodes.get(groupId)!.push(node);
    });

    const sortedGroups = quoteGroups
      .filter((g) => g.isActive)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    sortedGroups.forEach((group) => {
      const nodesInGroup = groupedNodes.get(group.id) || [];
      if (nodesInGroup.length > 0) {
        lines.push(`\n**${group.name}**`);
        nodesInGroup.forEach((node) => {
          const nodeOutputs = scopeOutputs[node.id];
          if (nodeOutputs && nodeOutputs.length > 0) {
            lines.push(`- ${nodeOutputs[0].templateText}`);
          } else {
            lines.push(`- ${node.label}${node.description ? `: ${node.description}` : ""}`);
          }
        });
      }
    });

    const ungroupedNodes = groupedNodes.get(null) || [];
    if (ungroupedNodes.length > 0) {
      lines.push("\n**Other Items**");
      ungroupedNodes.forEach((node) => {
        const nodeOutputs = scopeOutputs[node.id];
        if (nodeOutputs && nodeOutputs.length > 0) {
          lines.push(`- ${nodeOutputs[0].templateText}`);
        } else {
          lines.push(`- ${node.label}${node.description ? `: ${node.description}` : ""}`);
        }
      });
    }

    return lines.join("\n").trim();
  }, [selectedNodes, quoteGroups, scopeOutputs, scopeNodes]);

  const generateTextMutation = useMutation({
    mutationFn: async () => {
      const nodeIds = selectedNodes.map((n) => n.id);
      const response = await apiRequest("POST", "/api/scope/generate-text", {
        nodeIds,
        quoteContext,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedText(data.generatedText || "");
      toast({
        title: "Scope text generated",
        description: "AI has generated professional scope text for your selections.",
      });
    },
    onError: (error) => {
      toast({
        title: "Generation failed",
        description: error.message || "Failed to generate scope text. Please try again.",
        variant: "destructive",
      });
    },
  });

  const saveSelectionsMutation = useMutation({
    mutationFn: async () => {
      const selectionsArray = Array.from(selections.entries()).map(([nodeId, state]) => ({
        quoteId,
        nodeId,
        isSelected: state.selected,
        selectedOptionId: state.optionId || null,
        generatedText: generatedText || scopePreviewText || null,
      }));

      const response = await apiRequest(
        "POST",
        `/api/quotes/${quoteId}/scope-selections`,
        { selections: selectionsArray }
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes", quoteId, "scope-selections"] });
      toast({
        title: "Selections saved",
        description: "Your scope selections have been saved successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Save failed",
        description: error.message || "Failed to save selections. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCopyScope = async () => {
    const textToCopy = generatedText || scopePreviewText;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      toast({
        title: "Copied to clipboard",
        description: "Scope text has been copied to your clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Copy failed",
        description: "Could not copy to clipboard. Please select and copy manually.",
        variant: "destructive",
      });
    }
  };

  const handleAddToQuote = () => {
    const lineItems = selectedNodes.map((node) => ({
      category: node.lineItemCategory || "labour",
      description: node.label,
    }));
    
    const finalText = generatedText || scopePreviewText;
    onComplete?.(finalText, lineItems);
    
    toast({
      title: "Added to quote",
      description: `${lineItems.length} line items have been added to your quote.`,
    });
  };

  const isLoading = loadingNodes || loadingGroups || loadingSelections;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
        <div className="lg:col-span-2">
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  const displayText = generatedText || scopePreviewText;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <div className="lg:col-span-3">
        <Card>
          <CardHeader className="py-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Layers className="h-4 w-4" />
              Select Scope Items
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[500px]">
              <div className="p-4 space-y-2">
                {tree.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No scope items configured</p>
                    <p className="text-sm">Add scope nodes in the Scope Builder admin page</p>
                  </div>
                ) : (
                  tree.map((node) => (
                    <CheckboxTreeNode
                      key={node.id}
                      node={node}
                      selections={selections}
                      onToggleSelection={handleToggleSelection}
                      onSelectOption={handleSelectOption}
                      expandedGroups={expandedGroups}
                      onToggleGroup={handleToggleGroup}
                      quoteGroups={quoteGroups || []}
                      aiSuggestedNodeIds={aiSuggestedNodeIds}
                    />
                  ))
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2 space-y-4">
        <Card>
          <CardHeader className="py-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Scope of Works Preview
              {selectedNodes.length > 0 && (
                <Badge variant="secondary" className="ml-auto">
                  {selectedNodes.length} items
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[350px]">
              <div
                className="text-sm whitespace-pre-wrap"
                data-testid="text-scope-preview"
              >
                {displayText ? (
                  <div className="space-y-2">
                    {displayText.split("\n").map((line, i) => {
                      if (line.startsWith("**") && line.endsWith("**")) {
                        return (
                          <p key={i} className="font-semibold text-primary mt-4 first:mt-0">
                            {line.replace(/\*\*/g, "")}
                          </p>
                        );
                      }
                      if (line.startsWith("- ")) {
                        return (
                          <p key={i} className="pl-4 text-muted-foreground">
                            {line}
                          </p>
                        );
                      }
                      return line ? <p key={i}>{line}</p> : null;
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Select items to see scope preview</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-2">
          <Button
            onClick={() => generateTextMutation.mutate()}
            disabled={selectedNodes.length === 0 || generateTextMutation.isPending}
            className="w-full"
            data-testid="button-generate-scope"
          >
            {generateTextMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate Scope Text
              </>
            )}
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={handleCopyScope}
              disabled={!displayText}
              data-testid="button-copy-scope"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Text
                </>
              )}
            </Button>

            <Button
              variant="outline"
              onClick={() => saveSelectionsMutation.mutate()}
              disabled={selections.size === 0 || saveSelectionsMutation.isPending}
              data-testid="button-save-selections"
            >
              {saveSelectionsMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </>
              )}
            </Button>
          </div>

          {onComplete && (
            <Button
              onClick={handleAddToQuote}
              disabled={selectedNodes.length === 0}
              className="w-full"
              data-testid="button-add-to-quote"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add to Quote ({selectedNodes.length} items)
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ScopeBuilderWizard;
