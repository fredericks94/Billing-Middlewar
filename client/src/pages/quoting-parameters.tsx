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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
import {
  Plus,
  Upload,
  ChevronDown,
  ChevronRight,
  MoreVertical,
  Pencil,
  Trash2,
  Search,
} from "lucide-react";
import type { QuotingParameter, InsertQuotingParameter } from "@shared/schema";

const PARAM_TYPES = [
  "Number",
  "Area",
  "Linear Area",
  "Count",
  "Linear",
  "Picklist",
  "Formula",
];

function getTypeBadgeVariant(type: string) {
  switch (type) {
    case "Formula":
      return "default";
    case "Picklist":
      return "secondary";
    case "Area":
    case "Linear Area":
      return "outline";
    default:
      return "secondary";
  }
}

export default function QuotingParametersPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [editingParameter, setEditingParameter] = useState<QuotingParameter | null>(null);
  const [formData, setFormData] = useState<Partial<InsertQuotingParameter>>({
    name: "",
    paramType: "Number",
    section: "",
  });
  const [csvData, setCsvData] = useState("");

  const { data: parameters = [], isLoading } = useQuery<QuotingParameter[]>({
    queryKey: ["/api/quoting-parameters"],
  });

  const groupedParameters = useMemo(() => {
    const groups: Record<string, QuotingParameter[]> = {};
    const filtered = parameters.filter((p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.section?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    filtered.forEach((param) => {
      const section = param.section || "Uncategorized";
      if (!groups[section]) groups[section] = [];
      groups[section].push(param);
    });
    return groups;
  }, [parameters, searchTerm]);

  const sections = Object.keys(groupedParameters).sort();

  const createMutation = useMutation({
    mutationFn: async (data: InsertQuotingParameter) => {
      return apiRequest("/api/quoting-parameters", { method: "POST", body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quoting-parameters"] });
      toast({ title: "Parameter created successfully" });
      closeDialog();
    },
    onError: () => {
      toast({ title: "Failed to create parameter", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertQuotingParameter> }) => {
      return apiRequest(`/api/quoting-parameters/${id}`, { method: "PATCH", body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quoting-parameters"] });
      toast({ title: "Parameter updated successfully" });
      closeDialog();
    },
    onError: () => {
      toast({ title: "Failed to update parameter", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/quoting-parameters/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quoting-parameters"] });
      toast({ title: "Parameter deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete parameter", variant: "destructive" });
    },
  });

  const importMutation = useMutation({
    mutationFn: async (items: InsertQuotingParameter[]) => {
      return apiRequest("/api/quoting-parameters/import", { method: "POST", body: JSON.stringify({ items }) });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quoting-parameters"] });
      toast({ title: `Imported ${data.imported} parameters successfully` });
      setImportDialogOpen(false);
      setCsvData("");
    },
    onError: () => {
      toast({ title: "Failed to import parameters", variant: "destructive" });
    },
  });

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingParameter(null);
    setFormData({ name: "", paramType: "Number", section: "" });
  };

  const openAddDialog = () => {
    setEditingParameter(null);
    setFormData({ name: "", paramType: "Number", section: "" });
    setDialogOpen(true);
  };

  const openEditDialog = (param: QuotingParameter) => {
    setEditingParameter(param);
    setFormData({
      name: param.name,
      code: param.code || undefined,
      paramType: param.paramType,
      measurementType: param.measurementType || undefined,
      color: param.color || undefined,
      defaultValue: param.defaultValue || undefined,
      unit: param.unit || undefined,
      formula: param.formula || undefined,
      options: param.options || undefined,
      section: param.section || undefined,
      sortOrder: param.sortOrder || 0,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.paramType) {
      toast({ title: "Name and type are required", variant: "destructive" });
      return;
    }
    const data = formData as InsertQuotingParameter;
    if (editingParameter) {
      updateMutation.mutate({ id: editingParameter.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleImport = () => {
    try {
      const lines = csvData.trim().split("\n");
      if (lines.length < 2) {
        toast({ title: "CSV must have at least a header and one data row", variant: "destructive" });
        return;
      }
      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const items: InsertQuotingParameter[] = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(",").map((v) => v.trim());
        const item: any = {};
        headers.forEach((h, idx) => {
          const val = values[idx] || "";
          if (h === "name") item.name = val;
          else if (h === "code") item.code = val || null;
          else if (h === "paramtype" || h === "type") item.paramType = val || "Number";
          else if (h === "measurementtype") item.measurementType = val || null;
          else if (h === "color") item.color = val || null;
          else if (h === "defaultvalue" || h === "default") item.defaultValue = val || null;
          else if (h === "unit") item.unit = val || null;
          else if (h === "formula") item.formula = val || null;
          else if (h === "options") item.options = val || null;
          else if (h === "section") item.section = val || null;
          else if (h === "sortorder" || h === "order") item.sortOrder = parseInt(val) || 0;
        });
        if (item.name) items.push(item as InsertQuotingParameter);
      }

      if (items.length === 0) {
        toast({ title: "No valid parameters found in CSV", variant: "destructive" });
        return;
      }
      importMutation.mutate(items);
    } catch {
      toast({ title: "Invalid CSV format", variant: "destructive" });
    }
  };

  const toggleSection = (section: string) => {
    const newSet = new Set(expandedSections);
    if (newSet.has(section)) {
      newSet.delete(section);
    } else {
      newSet.add(section);
    }
    setExpandedSections(newSet);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-parameters">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Quote Parameters</h1>
          <p className="text-sm text-muted-foreground">
            Manage parameters used in quote calculations
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setImportDialogOpen(true)} data-testid="button-import-parameters">
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Button onClick={openAddDialog} data-testid="button-add-parameter">
            <Plus className="h-4 w-4 mr-2" />
            Add Parameter
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search parameters..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
          data-testid="input-search-parameters"
        />
      </div>

      <div className="space-y-3">
        {sections.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground" data-testid="text-no-parameters">
              No parameters found. Add your first parameter to get started.
            </CardContent>
          </Card>
        ) : (
          sections.map((section) => (
            <Card key={section} data-testid={`card-section-${section.replace(/\s+/g, "-").toLowerCase()}`}>
              <Collapsible
                open={expandedSections.has(section)}
                onOpenChange={() => toggleSection(section)}
              >
                <CollapsibleTrigger asChild>
                  <CardHeader className="cursor-pointer hover-elevate py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        {expandedSections.has(section) ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">
                          {section}
                        </CardTitle>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {groupedParameters[section].length} items
                      </Badge>
                    </div>
                  </CardHeader>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <CardContent className="pt-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-8"></TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Unit</TableHead>
                          <TableHead>Default</TableHead>
                          <TableHead>Formula / Options</TableHead>
                          <TableHead className="w-10"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {groupedParameters[section].map((param) => (
                          <TableRow key={param.id} data-testid={`row-parameter-${param.id}`}>
                            <TableCell>
                              {param.color && (
                                <div
                                  className="h-4 w-4 rounded"
                                  style={{ backgroundColor: param.color }}
                                  title={param.color}
                                  data-testid={`color-indicator-${param.id}`}
                                />
                              )}
                            </TableCell>
                            <TableCell className="font-medium" data-testid={`text-param-name-${param.id}`}>
                              {param.name}
                              {param.code && (
                                <span className="text-xs text-muted-foreground ml-2">
                                  ({param.code})
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant={getTypeBadgeVariant(param.paramType)} data-testid={`badge-type-${param.id}`}>
                                {param.paramType}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground" data-testid={`text-unit-${param.id}`}>
                              {param.unit || "-"}
                            </TableCell>
                            <TableCell className="text-muted-foreground" data-testid={`text-default-${param.id}`}>
                              {param.defaultValue || "-"}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate" data-testid={`text-formula-${param.id}`}>
                              {param.paramType === "Formula" && param.formula
                                ? param.formula
                                : param.paramType === "Picklist" && param.options
                                ? param.options
                                : "-"}
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" data-testid={`button-actions-${param.id}`}>
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => openEditDialog(param)} data-testid={`button-edit-${param.id}`}>
                                    <Pencil className="h-4 w-4 mr-2" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => deleteMutation.mutate(param.id)}
                                    className="text-destructive"
                                    data-testid={`button-delete-${param.id}`}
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
                  </CardContent>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingParameter ? "Edit Parameter" : "Add Parameter"}
            </DialogTitle>
            <DialogDescription>
              {editingParameter ? "Update the parameter details below." : "Create a new quoting parameter."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name || ""}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Ceilings"
                  data-testid="input-param-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="code">Code</Label>
                <Input
                  id="code"
                  value={formData.code || ""}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="e.g., CEIL"
                  data-testid="input-param-code"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="paramType">Type *</Label>
                <Select
                  value={formData.paramType || "Number"}
                  onValueChange={(v) => setFormData({ ...formData, paramType: v })}
                >
                  <SelectTrigger data-testid="select-param-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PARAM_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit">Unit</Label>
                <Input
                  id="unit"
                  value={formData.unit || ""}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  placeholder="e.g., m²"
                  data-testid="input-param-unit"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="section">Section</Label>
                <Input
                  id="section"
                  value={formData.section || ""}
                  onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                  placeholder="e.g., INPUTS PLASTER"
                  data-testid="input-param-section"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="color">Color</Label>
                <Input
                  id="color"
                  type="color"
                  value={formData.color || "#000000"}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="h-9 p-1"
                  data-testid="input-param-color"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="defaultValue">Default Value</Label>
              <Input
                id="defaultValue"
                value={formData.defaultValue || ""}
                onChange={(e) => setFormData({ ...formData, defaultValue: e.target.value })}
                placeholder="e.g., 0"
                data-testid="input-param-default"
              />
            </div>
            {formData.paramType === "Formula" && (
              <div className="space-y-2">
                <Label htmlFor="formula">Formula</Label>
                <Input
                  id="formula"
                  value={formData.formula || ""}
                  onChange={(e) => setFormData({ ...formData, formula: e.target.value })}
                  placeholder="e.g., {Ceilings}+{Walls}"
                  data-testid="input-param-formula"
                />
              </div>
            )}
            {formData.paramType === "Picklist" && (
              <div className="space-y-2">
                <Label htmlFor="options">Options (semicolon-separated)</Label>
                <Input
                  id="options"
                  value={formData.options || ""}
                  onChange={(e) => setFormData({ ...formData, options: e.target.value })}
                  placeholder="e.g., Yes; No"
                  data-testid="input-param-options"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} data-testid="button-cancel">
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-parameter"
            >
              {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle data-testid="text-import-dialog-title">Import Parameters from CSV</DialogTitle>
            <DialogDescription>
              Paste CSV data with columns: name, code, paramType, section, unit, defaultValue, formula, options
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Textarea
              value={csvData}
              onChange={(e) => setCsvData(e.target.value)}
              placeholder="name,paramType,section,unit,defaultValue&#10;Ceilings,Area,INPUTS PLASTER,m²,0&#10;Walls,Area,INPUTS PLASTER,m²,0"
              className="min-h-[200px] font-mono text-sm"
              data-testid="textarea-csv-import"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportDialogOpen(false)} data-testid="button-cancel-import">
              Cancel
            </Button>
            <Button onClick={handleImport} disabled={importMutation.isPending} data-testid="button-submit-import">
              {importMutation.isPending ? "Importing..." : "Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
