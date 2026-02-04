import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { FileText, Plus, Edit, Trash2, Shield, AlertTriangle, HardHat, X, Sparkles, Upload, Loader2 } from "lucide-react";

interface HazardItem {
  hazard: string;
  risk: string;
  controls: string[];
}

interface SwmsTemplate {
  id: number;
  name: string;
  description: string | null;
  taskType: string;
  templatePath: string;
  hazards: HazardItem[] | null;
  ppeRequired: string[] | null;
  version: number | null;
  isActive: boolean | null;
  createdBy: number | null;
  createdAt: string;
  updatedAt: string;
}

type FormData = {
  name: string;
  description: string;
  taskType: string;
  templatePath: string;
  hazards: HazardItem[];
  ppeRequired: string[];
  isActive: boolean;
};

const TASK_TYPES = [
  { value: "framing", label: "Framing/Battens" },
  { value: "plastering", label: "Plastering" },
  { value: "insulation", label: "Insulation" },
  { value: "ceilings", label: "Ceilings" },
  { value: "cornices", label: "Cornices" },
  { value: "general", label: "General" },
];

const initialFormData: FormData = {
  name: "",
  description: "",
  taskType: "",
  templatePath: "/templates/swms-default.pdf",
  hazards: [],
  ppeRequired: [],
  isActive: true,
};

function ArrayItemsEditor({
  items,
  onAdd,
  onRemove,
  inputTestId,
  buttonTestId,
  placeholder,
  icon: Icon,
}: {
  items: string[];
  onAdd: (item: string) => void;
  onRemove: (index: number) => void;
  inputTestId: string;
  buttonTestId: string;
  placeholder: string;
  icon: typeof HardHat;
}) {
  const [newItem, setNewItem] = useState("");

  const handleAdd = () => {
    if (newItem.trim()) {
      onAdd(newItem.trim());
      setNewItem("");
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder={placeholder}
          data-testid={inputTestId}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={handleAdd} data-testid={buttonTestId}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {items.map((item, index) => (
            <Badge key={index} variant="secondary" className="gap-1 pr-1">
              <Icon className="h-3 w-3" />
              {item}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-4 w-4 ml-1 no-default-hover-elevate"
                onClick={() => onRemove(index)}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

function HazardEditor({
  hazards,
  onUpdate,
}: {
  hazards: HazardItem[];
  onUpdate: (hazards: HazardItem[]) => void;
}) {
  const [newHazard, setNewHazard] = useState("");
  const [newRisk, setNewRisk] = useState("");
  const [newControl, setNewControl] = useState("");

  const addHazard = () => {
    if (newHazard.trim()) {
      onUpdate([...hazards, { hazard: newHazard.trim(), risk: newRisk.trim() || "Medium", controls: [] }]);
      setNewHazard("");
      setNewRisk("");
    }
  };

  const removeHazard = (index: number) => {
    onUpdate(hazards.filter((_, i) => i !== index));
  };

  const addControl = (hazardIndex: number) => {
    if (newControl.trim()) {
      const updated = [...hazards];
      updated[hazardIndex] = {
        ...updated[hazardIndex],
        controls: [...updated[hazardIndex].controls, newControl.trim()],
      };
      onUpdate(updated);
      setNewControl("");
    }
  };

  const removeControl = (hazardIndex: number, controlIndex: number) => {
    const updated = [...hazards];
    updated[hazardIndex] = {
      ...updated[hazardIndex],
      controls: updated[hazardIndex].controls.filter((_, i) => i !== controlIndex),
    };
    onUpdate(updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={newHazard}
          onChange={(e) => setNewHazard(e.target.value)}
          placeholder="Hazard description"
          data-testid="input-hazard-item"
          className="flex-1"
        />
        <Select value={newRisk} onValueChange={setNewRisk}>
          <SelectTrigger className="w-28">
            <SelectValue placeholder="Risk" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Low">Low</SelectItem>
            <SelectItem value="Medium">Medium</SelectItem>
            <SelectItem value="High">High</SelectItem>
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" onClick={addHazard} data-testid="button-add-hazard">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {hazards.map((hazard, hazardIndex) => (
        <Card key={hazardIndex} className="p-3">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span className="font-medium text-sm">{hazard.hazard}</span>
                <Badge variant={hazard.risk === "High" ? "destructive" : hazard.risk === "Medium" ? "secondary" : "outline"} className="text-xs">
                  {hazard.risk}
                </Badge>
              </div>
            </div>
            <Button type="button" variant="ghost" size="icon" onClick={() => removeHazard(hazardIndex)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="pl-6 space-y-2">
            <Label className="text-xs text-muted-foreground">Control Measures</Label>
            <div className="flex gap-2">
              <Input
                value={newControl}
                onChange={(e) => setNewControl(e.target.value)}
                placeholder="Add control measure"
                data-testid="input-control-item"
                className="text-sm"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addControl(hazardIndex);
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => addControl(hazardIndex)} data-testid="button-add-control">
                <Plus className="h-3 w-3" />
              </Button>
            </div>
            {hazard.controls.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {hazard.controls.map((control, controlIndex) => (
                  <Badge key={controlIndex} variant="outline" className="gap-1 pr-1 text-xs">
                    <Shield className="h-3 w-3" />
                    {control}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-4 w-4 ml-1 no-default-hover-elevate"
                      onClick={() => removeControl(hazardIndex, controlIndex)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function SwmsTemplatesPage() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [aiImportDialogOpen, setAiImportDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<SwmsTemplate | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<SwmsTemplate | null>(null);
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [aiImportText, setAiImportText] = useState("");
  const [aiImportFile, setAiImportFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const { data: templates, isLoading } = useQuery<SwmsTemplate[]>({
    queryKey: ["/api/swms-templates"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/swms-templates", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/swms-templates"] });
      toast({ title: "Template created", description: "SWMS template has been created successfully." });
      closeDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create template.", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<FormData> }) => {
      const response = await apiRequest("PATCH", `/api/swms-templates/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/swms-templates"] });
      toast({ title: "Template updated", description: "SWMS template has been updated successfully." });
      closeDialog();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update template.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/swms-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/swms-templates"] });
      toast({ title: "Template deactivated", description: "SWMS template has been deactivated." });
      setDeleteDialogOpen(false);
      setTemplateToDelete(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to deactivate template.", variant: "destructive" });
    },
  });

  const openCreateDialog = () => {
    setEditingTemplate(null);
    setFormData(initialFormData);
    setDialogOpen(true);
  };

  const openEditDialog = (template: SwmsTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description || "",
      taskType: template.taskType,
      templatePath: template.templatePath,
      hazards: template.hazards || [],
      ppeRequired: template.ppeRequired || [],
      isActive: template.isActive ?? true,
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingTemplate(null);
    setFormData(initialFormData);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.taskType) {
      toast({ title: "Validation Error", description: "Name and Task Type are required.", variant: "destructive" });
      return;
    }

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const confirmDelete = (template: SwmsTemplate) => {
    setTemplateToDelete(template);
    setDeleteDialogOpen(true);
  };

  const handleDelete = () => {
    if (templateToDelete) {
      deleteMutation.mutate(templateToDelete.id);
    }
  };

  const addPPE = (item: string) => {
    setFormData((prev) => ({ ...prev, ppeRequired: [...prev.ppeRequired, item] }));
  };

  const removePPE = (index: number) => {
    setFormData((prev) => ({ ...prev, ppeRequired: prev.ppeRequired.filter((_, i) => i !== index) }));
  };

  const handleAiImport = async () => {
    if (!aiImportText.trim() && !aiImportFile) {
      toast({ title: "Missing Content", description: "Please paste your SWMS content or upload a file.", variant: "destructive" });
      return;
    }

    setIsAnalyzing(true);
    try {
      const formDataPayload = new FormData();
      if (aiImportFile) {
        formDataPayload.append('file', aiImportFile);
      }
      if (aiImportText.trim()) {
        formDataPayload.append('textContent', aiImportText);
      }

      const response = await fetch('/api/swms-templates/ai-import', {
        method: 'POST',
        body: formDataPayload,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to analyze document');
      }

      const result = await response.json();
      
      // Pre-fill the form with extracted data
      setFormData({
        name: result.data.name,
        description: result.data.description,
        taskType: result.data.taskType,
        templatePath: result.data.templatePath,
        hazards: result.data.hazards,
        ppeRequired: result.data.ppeRequired,
        isActive: result.data.isActive,
      });

      // Close AI dialog and open edit dialog
      setAiImportDialogOpen(false);
      setAiImportText("");
      setAiImportFile(null);
      setEditingTemplate(null);
      setDialogOpen(true);

      toast({ title: "AI Analysis Complete", description: "Review the extracted data and make any adjustments before saving." });
    } catch (error) {
      console.error('AI import error:', error);
      toast({ 
        title: "Analysis Failed", 
        description: error instanceof Error ? error.message : "Could not analyze the document.", 
        variant: "destructive" 
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const activeCount = templates?.filter((t) => t.isActive).length || 0;
  const totalCount = templates?.length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6" data-testid="page-swms-templates">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">SWMS Templates</h1>
          <p className="text-muted-foreground">Manage Safe Work Method Statement templates</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setAiImportDialogOpen(true)} data-testid="button-ai-import">
            <Sparkles className="h-4 w-4 mr-2" />
            AI Import
          </Button>
          <Button onClick={openCreateDialog} data-testid="button-add-template">
            <Plus className="h-4 w-4 mr-2" />
            Add Template
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Templates</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? <Skeleton className="h-8 w-12" /> : totalCount}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Templates</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? <Skeleton className="h-8 w-12" /> : activeCount}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Task Types</CardTitle>
            <HardHat className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                new Set(templates?.map((t) => t.taskType)).size
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Templates</CardTitle>
          <CardDescription>
            Configure SWMS templates for different work types
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : templates && templates.length > 0 ? (
            <Table data-testid="table-swms-templates">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Task Type</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.id} data-testid={`row-template-${template.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{template.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {template.taskType}
                      </Badge>
                    </TableCell>
                    <TableCell>v{template.version || 1}</TableCell>
                    <TableCell>
                      <Badge variant={template.isActive ? "default" : "secondary"}>
                        {template.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(template)}
                          data-testid={`button-edit-template-${template.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => confirmDelete(template)}
                          data-testid="button-delete-template"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No SWMS templates found</p>
              <p className="text-sm">Create your first template to get started</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-edit-template">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "Create Template"}</DialogTitle>
            <DialogDescription>
              {editingTemplate
                ? "Update the SWMS template details below"
                : "Fill in the details to create a new SWMS template"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Template Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Plastering Safe Work Method Statement"
                data-testid="input-template-name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="taskType">Task Type</Label>
              <Select
                value={formData.taskType}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, taskType: value }))}
                data-testid="select-task-type"
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select task type" />
                </SelectTrigger>
                <SelectContent>
                  {TASK_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Content / Instructions</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Detailed SWMS content and instructions..."
                rows={4}
                data-testid="textarea-content"
              />
            </div>

            <div className="space-y-2">
              <Label>Hazards and Control Measures</Label>
              <HazardEditor
                hazards={formData.hazards}
                onUpdate={(hazards) => setFormData((prev) => ({ ...prev, hazards }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Required PPE</Label>
              <ArrayItemsEditor
                items={formData.ppeRequired}
                onAdd={addPPE}
                onRemove={removePPE}
                inputTestId="input-ppe-item"
                buttonTestId="button-add-ppe"
                placeholder="Add PPE item (e.g., Hard Hat, Safety Glasses)"
                icon={HardHat}
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, isActive: checked }))}
                data-testid="switch-is-active"
              />
              <Label htmlFor="isActive">Active</Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-template"
              >
                {createMutation.isPending || updateMutation.isPending
                  ? "Saving..."
                  : editingTemplate
                  ? "Update Template"
                  : "Create Template"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Template</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to deactivate "{templateToDelete?.name}"? This template will no
              longer be available for new SWMS documents but existing documents will not be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? "Deactivating..." : "Deactivate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={aiImportDialogOpen} onOpenChange={setAiImportDialogOpen}>
        <DialogContent className="max-w-2xl" data-testid="dialog-ai-import">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI-Powered SWMS Import
            </DialogTitle>
            <DialogDescription>
              Upload your existing SWMS document or paste the content below. AI will extract and structure the data automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Upload Document</Label>
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                <input
                  type="file"
                  accept=".pdf,.txt,.doc,.docx"
                  onChange={(e) => setAiImportFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="swms-file-upload"
                  data-testid="input-file-upload"
                />
                <label htmlFor="swms-file-upload" className="cursor-pointer">
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  {aiImportFile ? (
                    <p className="text-sm font-medium">{aiImportFile.name}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Click to upload PDF, TXT, or DOC file</p>
                  )}
                </label>
                {aiImportFile && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2"
                    onClick={() => setAiImportFile(null)}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Remove
                  </Button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">OR</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="swms-text">Paste SWMS Content</Label>
              <Textarea
                id="swms-text"
                value={aiImportText}
                onChange={(e) => setAiImportText(e.target.value)}
                placeholder="Paste your existing SWMS content here... Include hazards, control measures, and PPE requirements."
                rows={8}
                data-testid="textarea-swms-content"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAiImportDialogOpen(false)} disabled={isAnalyzing}>
              Cancel
            </Button>
            <Button onClick={handleAiImport} disabled={isAnalyzing || (!aiImportText.trim() && !aiImportFile)} data-testid="button-analyze-swms">
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Analyze with AI
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
