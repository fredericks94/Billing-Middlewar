import { useState, useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { 
  Upload, 
  FileSpreadsheet, 
  Sparkles, 
  Eye, 
  CheckCircle2, 
  AlertCircle, 
  XCircle, 
  ChevronRight, 
  ChevronLeft, 
  X, 
  Loader2, 
  Building2,
  ChevronDown,
  Info,
  RefreshCw,
  Edit3,
  Check,
  ArrowRight,
  FileText
} from "lucide-react";
import type { Builder } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface ImportWizardProps {
  entityType: "jobs" | "customers" | "vendors" | "employees" | "timesheets" | "budgets" | "quotes";
  onClose: () => void;
  onSuccess: () => void;
}

interface ColumnMapping {
  sourceColumn: string;
  targetField: string | null;
  confidence: number;
  sampleValues: string[];
  explanation?: string;
}

interface ImportAnalysis {
  id: number;
  columns: ColumnMapping[];
  totalRows: number;
  availableFields: { value: string; label: string; required?: boolean }[];
}

interface PreviewRow {
  rowNumber: number;
  status: "valid" | "matched" | "error";
  data: Record<string, string>;
  errors?: string[];
  matchedRecord?: { id: string; name: string };
}

interface PreviewResult {
  rows: PreviewRow[];
  summary: {
    total: number;
    valid: number;
    matched: number;
    errors: number;
  };
}

interface ImportResult {
  success: boolean;
  created: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
  message?: string;
}

const ENTITY_LABELS: Record<ImportWizardProps["entityType"], string> = {
  jobs: "Jobs",
  customers: "Customers",
  vendors: "Vendors",
  employees: "Employees",
  timesheets: "Timesheets",
  budgets: "Budget Items",
  quotes: "Quote Line Items",
};

const STEPS = [
  { id: 1, name: "Upload" },
  { id: 2, name: "Map Fields" },
  { id: 3, name: "Review" },
  { id: 4, name: "Complete" },
];

export function ImportWizard({ entityType, onClose, onSuccess }: ImportWizardProps) {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [importId, setImportId] = useState<number | null>(null);
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedBuilderId, setSelectedBuilderId] = useState<string>("");
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [editingCell, setEditingCell] = useState<{ row: number; field: string } | null>(null);
  const [editingValue, setEditingValue] = useState<string>("");
  const [duplicateAction, setDuplicateAction] = useState<"skip" | "update">("skip");

  const { data: builders = [] } = useQuery<Builder[]>({
    queryKey: ["/api/builders"],
    enabled: entityType === "jobs",
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("entityType", entityType);
      if (entityType === "jobs" && selectedBuilderId && selectedBuilderId !== "none") {
        formData.append("builderId", selectedBuilderId);
      }
      
      const response = await fetch("/api/imports", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Upload failed");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      const id = data.import?.id || data.id;
      setImportId(id);
      analyzeMutation.mutate(id);
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/imports/${id}/analyze`);
      return response.json();
    },
    onSuccess: (data: ImportAnalysis) => {
      setAnalysis(data);
      setMappings(data.columns);
      setCurrentStep(2);
    },
    onError: (error: Error) => {
      toast({ title: "Analysis failed", description: error.message, variant: "destructive" });
    },
  });

  const updateMappingsMutation = useMutation({
    mutationFn: async (updatedMappings: ColumnMapping[]) => {
      const response = await apiRequest("PATCH", `/api/imports/${importId}/mappings`, {
        mappings: updatedMappings,
      });
      return response.json();
    },
    onSuccess: () => {
      previewMutation.mutate();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update mappings", description: error.message, variant: "destructive" });
    },
  });

  const previewMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/imports/${importId}/preview`);
      return response.json();
    },
    onSuccess: (data: PreviewResult) => {
      setPreview(data);
      setCurrentStep(3);
    },
    onError: (error: Error) => {
      toast({ title: "Preview failed", description: error.message, variant: "destructive" });
    },
  });

  const executeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/imports/${importId}/execute`, {
        duplicateAction,
      });
      return response.json();
    },
    onSuccess: (data: ImportResult) => {
      setImportResult(data);
      setCurrentStep(4);
      if (data.success && data.created > 0) {
        onSuccess();
      }
    },
    onError: (error: Error) => {
      toast({ title: "Import failed", description: error.message, variant: "destructive" });
    },
  });

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.type === "text/csv" || droppedFile.name.endsWith(".csv")) {
        setFile(droppedFile);
        uploadMutation.mutate(droppedFile);
      } else {
        toast({ title: "Invalid file type", description: "Please upload a CSV file", variant: "destructive" });
      }
    }
  }, [toast, uploadMutation]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      uploadMutation.mutate(selectedFile);
    }
  }, [uploadMutation]);

  const handleMappingChange = (sourceColumn: string, targetField: string) => {
    setMappings((prev) =>
      prev.map((m) =>
        m.sourceColumn === sourceColumn
          ? { ...m, targetField: targetField === "skip" ? null : targetField }
          : m
      )
    );
  };

  const handleProceedToPreview = () => {
    updateMappingsMutation.mutate(mappings);
  };

  const handleExecuteImport = () => {
    executeMutation.mutate();
  };

  const toggleRowExpanded = (rowNumber: number) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(rowNumber)) {
        next.delete(rowNumber);
      } else {
        next.add(rowNumber);
      }
      return next;
    });
  };

  const startEditing = (rowNumber: number, field: string, value: string) => {
    setEditingCell({ row: rowNumber, field });
    setEditingValue(String(value || ""));
  };

  const saveEdit = () => {
    if (!editingCell || !preview) return;
    
    setPreview(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        rows: prev.rows.map(row => {
          if (row.rowNumber === editingCell.row) {
            return {
              ...row,
              data: {
                ...row.data,
                [editingCell.field]: editingValue
              }
            };
          }
          return row;
        })
      };
    });
    setEditingCell(null);
    setEditingValue("");
  };

  const getRequiredFields = () => {
    return analysis?.availableFields.filter(f => f.required) || [];
  };

  const getUnmappedRequiredFields = () => {
    const requiredFields = getRequiredFields();
    const mappedTargets = new Set(mappings.map(m => m.targetField).filter(Boolean));
    return requiredFields.filter(f => !mappedTargets.has(f.value));
  };

  const isLoading = uploadMutation.isPending || analyzeMutation.isPending || updateMappingsMutation.isPending || previewMutation.isPending || executeMutation.isPending;

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return "bg-emerald-500";
    if (confidence >= 0.5) return "bg-amber-500";
    return "bg-muted-foreground/30";
  };

  const generateExplanation = (mapping: ColumnMapping) => {
    if (mapping.explanation) return mapping.explanation;
    const samples = mapping.sampleValues.slice(0, 2).join(", ");
    if (mapping.confidence >= 0.8) {
      return `Column name "${mapping.sourceColumn}" strongly matches. Sample values: ${samples}`;
    } else if (mapping.confidence >= 0.5) {
      return `Partial match based on values like: ${samples}`;
    }
    return `Low confidence. Review samples: ${samples}`;
  };

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden bg-background" data-testid="dialog-import-wizard">
        <DialogHeader className="px-6 py-4 border-b border-border">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold" data-testid="text-wizard-title">
              Import {ENTITY_LABELS[entityType]}
            </DialogTitle>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onClose}
              className="h-8 w-8"
              data-testid="button-close"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="flex items-center gap-1 mt-4" data-testid="wizard-steps">
            {STEPS.map((step, index) => (
              <div key={step.id} className="flex items-center flex-1">
                <div className="flex items-center gap-2 flex-1">
                  <div
                    className={`
                      flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium transition-all
                      ${currentStep === step.id 
                        ? "bg-primary text-primary-foreground" 
                        : currentStep > step.id 
                          ? "bg-emerald-500/20 text-emerald-500" 
                          : "bg-muted text-muted-foreground"
                      }
                    `}
                    data-testid={`step-indicator-${step.id}`}
                  >
                    {currentStep > step.id ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      step.id
                    )}
                  </div>
                  <span className={`text-sm hidden sm:inline ${
                    currentStep === step.id ? "text-foreground font-medium" : "text-muted-foreground"
                  }`}>
                    {step.name}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <div className={`h-px flex-1 mx-2 ${
                    currentStep > step.id ? "bg-emerald-500/50" : "bg-border"
                  }`} />
                )}
              </div>
            ))}
          </div>
        </DialogHeader>

        <div className="min-h-[400px] max-h-[calc(90vh-140px)] overflow-y-auto">
          {currentStep === 1 && (
            <div className="p-6" data-testid="card-upload-step">
              {entityType === "jobs" && builders.length > 0 && (
                <div className="mb-6" data-testid="builder-selection">
                  <label className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    Assign to Builder (optional)
                  </label>
                  <Select
                    value={selectedBuilderId}
                    onValueChange={setSelectedBuilderId}
                    data-testid="select-builder"
                  >
                    <SelectTrigger className="w-full mt-1.5" data-testid="trigger-builder">
                      <SelectValue placeholder="Select a builder..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Builder</SelectItem>
                      {builders.map((builder) => (
                        <SelectItem key={builder.id} value={String(builder.id)}>
                          {builder.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {uploadMutation.isPending || analyzeMutation.isPending ? (
                <div className="flex flex-col items-center justify-center py-16" data-testid="upload-loading">
                  <div className="relative mb-6">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                      {uploadMutation.isPending ? (
                        <Upload className="w-7 h-7 text-primary" />
                      ) : (
                        <Sparkles className="w-7 h-7 text-primary" />
                      )}
                    </div>
                    <div className="absolute -bottom-1 -right-1">
                      <Loader2 className="w-5 h-5 text-primary animate-spin" />
                    </div>
                  </div>
                  <h3 className="font-medium text-lg mb-1">
                    {uploadMutation.isPending ? "Uploading file..." : "Analyzing columns..."}
                  </h3>
                  <p className="text-sm text-muted-foreground text-center max-w-xs">
                    {uploadMutation.isPending 
                      ? "Please wait while we process your file" 
                      : "AI is reading your data to suggest the best field mappings"
                    }
                  </p>
                  <div className="w-48 mt-6">
                    <Progress 
                      value={uploadMutation.isPending ? 40 : 70} 
                      className="h-1" 
                    />
                  </div>
                </div>
              ) : file ? (
                <div className="flex flex-col items-center justify-center py-12" data-testid="file-uploaded">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
                    <FileText className="w-6 h-6 text-emerald-500" />
                  </div>
                  <p className="font-medium mb-1">{file.name}</p>
                  <p className="text-sm text-muted-foreground mb-4">
                    {formatFileSize(file.size)}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFile(null);
                      setImportId(null);
                    }}
                    data-testid="button-change-file"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-2" />
                    Change file
                  </Button>
                </div>
              ) : (
                <div
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  className={`
                    relative border-2 border-dashed rounded-xl p-12 text-center transition-all cursor-pointer
                    ${dragActive
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50 hover:bg-muted/30"
                    }
                  `}
                  data-testid="dropzone"
                >
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    id="file-upload"
                    data-testid="input-file"
                  />
                  <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mx-auto mb-4">
                    <FileSpreadsheet className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <p className="font-medium mb-1">
                    Drop your CSV file here
                  </p>
                  <p className="text-sm text-muted-foreground">
                    or click to browse files
                  </p>
                </div>
              )}
            </div>
          )}

          {currentStep === 2 && analysis && (
            <div className="p-6" data-testid="card-mapping-step">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-medium">Column Mapping</h3>
                  <p className="text-sm text-muted-foreground">
                    {analysis.totalRows} rows detected
                  </p>
                </div>
                {getUnmappedRequiredFields().length > 0 && (
                  <Badge variant="outline" className="text-amber-500 border-amber-500/30">
                    <AlertCircle className="w-3 h-3 mr-1" />
                    {getUnmappedRequiredFields().length} required field(s) unmapped
                  </Badge>
                )}
              </div>

              {isLoading ? (
                <div className="space-y-3" data-testid="mapping-loading">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {mappings.map((mapping) => {
                    const isRequired = analysis.availableFields.find(
                      f => f.value === mapping.targetField
                    )?.required;
                    const isUnmappedRequired = !mapping.targetField && 
                      getUnmappedRequiredFields().some(f => 
                        mapping.sourceColumn.toLowerCase().includes(f.value.toLowerCase())
                      );

                    return (
                      <div 
                        key={mapping.sourceColumn}
                        className={`
                          rounded-lg border p-4 transition-colors
                          ${isUnmappedRequired ? "border-amber-500/50 bg-amber-500/5" : "border-border"}
                        `}
                        data-testid={`row-mapping-${mapping.sourceColumn}`}
                      >
                        <div className="flex items-start gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="font-medium text-sm truncate">
                                {mapping.sourceColumn}
                              </span>
                              {isRequired && (
                                <Badge variant="secondary" className="text-xs">
                                  Required
                                </Badge>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-2 mb-2">
                              <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                                <div 
                                  className={`h-full rounded-full transition-all ${getConfidenceColor(mapping.confidence)}`}
                                  style={{ width: `${mapping.confidence * 100}%` }}
                                />
                              </div>
                              <span className="text-xs text-muted-foreground w-8">
                                {Math.round(mapping.confidence * 100)}%
                              </span>
                            </div>

                            <Collapsible>
                              <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                                <Info className="w-3 h-3" />
                                Why this mapping?
                                <ChevronDown className="w-3 h-3" />
                              </CollapsibleTrigger>
                              <CollapsibleContent className="pt-2">
                                <p className="text-xs text-muted-foreground bg-muted/50 rounded-md p-2">
                                  {generateExplanation(mapping)}
                                </p>
                              </CollapsibleContent>
                            </Collapsible>
                          </div>

                          <div className="flex items-center gap-2">
                            <ArrowRight className="w-4 h-4 text-muted-foreground" />
                            <Select
                              value={mapping.targetField || "skip"}
                              onValueChange={(value) => handleMappingChange(mapping.sourceColumn, value)}
                              data-testid={`select-mapping-${mapping.sourceColumn}`}
                            >
                              <SelectTrigger className="w-44" data-testid={`trigger-mapping-${mapping.sourceColumn}`}>
                                <SelectValue placeholder="Select field" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="skip">
                                  <span className="text-muted-foreground">Skip column</span>
                                </SelectItem>
                                {analysis.availableFields.map((field) => (
                                  <SelectItem key={field.value} value={field.value}>
                                    {field.label}
                                    {field.required && " *"}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
                <Button 
                  variant="ghost" 
                  onClick={() => setCurrentStep(1)} 
                  data-testid="button-back-to-upload"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
                <Button 
                  onClick={handleProceedToPreview} 
                  disabled={isLoading}
                  data-testid="button-proceed-preview"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : null}
                  Continue
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {currentStep === 3 && preview && (
            <div className="p-6" data-testid="card-preview-step">
              <div className="grid grid-cols-4 gap-3 mb-6" data-testid="preview-summary">
                <div className="rounded-lg border border-border p-3 text-center">
                  <div className="text-2xl font-semibold" data-testid="text-total-count">
                    {preview.summary.total}
                  </div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-center">
                  <div className="text-2xl font-semibold text-emerald-500" data-testid="text-valid-count">
                    {preview.summary.valid}
                  </div>
                  <div className="text-xs text-muted-foreground">Valid</div>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-center">
                  <div className="text-2xl font-semibold text-amber-500" data-testid="text-matched-count">
                    {preview.summary.matched}
                  </div>
                  <div className="text-xs text-muted-foreground">Duplicates</div>
                </div>
                <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-center">
                  <div className="text-2xl font-semibold text-red-500" data-testid="text-error-count">
                    {preview.summary.errors}
                  </div>
                  <div className="text-xs text-muted-foreground">Errors</div>
                </div>
              </div>

              {preview.summary.matched > 0 && (
                <div className="mb-4 p-3 rounded-lg border border-border bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">
                        {preview.summary.matched} duplicate records found
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Choose how to handle records that already exist
                      </p>
                    </div>
                    <Select
                      value={duplicateAction}
                      onValueChange={(v: "skip" | "update") => setDuplicateAction(v)}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="skip">Skip duplicates</SelectItem>
                        <SelectItem value="update">Update existing</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <ScrollArea className="h-[280px] rounded-lg border border-border">
                <Table data-testid="table-preview">
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow className="border-b border-border">
                      <TableHead className="w-12 text-xs">#</TableHead>
                      <TableHead className="w-20 text-xs">Status</TableHead>
                      <TableHead className="text-xs">Data</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.slice(0, 100).map((row) => (
                      <Collapsible key={row.rowNumber} asChild open={expandedRows.has(row.rowNumber)}>
                        <>
                          <TableRow 
                            className={`
                              cursor-pointer transition-colors
                              ${row.status === "error" ? "bg-red-500/5" : ""}
                              ${row.status === "matched" ? "bg-amber-500/5" : ""}
                            `}
                            onClick={() => row.status !== "valid" && toggleRowExpanded(row.rowNumber)}
                            data-testid={`row-preview-${row.rowNumber}`}
                          >
                            <TableCell className="text-xs text-muted-foreground">
                              {row.rowNumber}
                            </TableCell>
                            <TableCell>
                              {row.status === "valid" && (
                                <div className="flex items-center gap-1 text-emerald-500">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span className="text-xs">Valid</span>
                                </div>
                              )}
                              {row.status === "matched" && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div className="flex items-center gap-1 text-amber-500 cursor-help">
                                      <AlertCircle className="w-3.5 h-3.5" />
                                      <span className="text-xs">Duplicate</span>
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    Matches: {row.matchedRecord?.name}
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {row.status === "error" && (
                                <div className="flex items-center gap-1 text-red-500">
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span className="text-xs">Error</span>
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {Object.entries(row.data).slice(0, 4).map(([key, value]) => (
                                  <span 
                                    key={key} 
                                    className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                                  >
                                    {String(value).substring(0, 20)}
                                    {String(value).length > 20 ? "..." : ""}
                                  </span>
                                ))}
                                {Object.keys(row.data).length > 4 && (
                                  <span className="text-xs text-muted-foreground">
                                    +{Object.keys(row.data).length - 4} more
                                  </span>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                          <CollapsibleContent asChild>
                            <TableRow className="bg-muted/30">
                              <TableCell colSpan={3} className="p-4">
                                {row.status === "error" && row.errors && (
                                  <div className="mb-3">
                                    <p className="text-xs font-medium text-red-500 mb-1">Errors:</p>
                                    <ul className="text-xs text-red-400 list-disc list-inside space-y-0.5">
                                      {row.errors.map((error, i) => (
                                        <li key={i}>{error}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                                {row.status === "matched" && row.matchedRecord && (
                                  <div className="mb-3">
                                    <p className="text-xs text-amber-500">
                                      Will {duplicateAction === "update" ? "update" : "skip"}: {row.matchedRecord.name}
                                    </p>
                                  </div>
                                )}
                                <div className="grid grid-cols-2 gap-2">
                                  {Object.entries(row.data).map(([key, value]) => (
                                    <div key={key} className="flex items-center gap-2">
                                      <span className="text-xs text-muted-foreground w-24 truncate">
                                        {key}:
                                      </span>
                                      {editingCell?.row === row.rowNumber && editingCell?.field === key ? (
                                        <div className="flex items-center gap-1 flex-1">
                                          <Input
                                            value={editingValue}
                                            onChange={(e) => setEditingValue(e.target.value)}
                                            className="h-7 text-xs"
                                            autoFocus
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter") saveEdit();
                                              if (e.key === "Escape") {
                                                setEditingCell(null);
                                                setEditingValue("");
                                              }
                                            }}
                                          />
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-6 w-6 text-green-600"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              saveEdit();
                                            }}
                                          >
                                            <Check className="w-3 h-3" />
                                          </Button>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-6 w-6 text-muted-foreground"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setEditingCell(null);
                                              setEditingValue("");
                                            }}
                                          >
                                            <X className="w-3 h-3" />
                                          </Button>
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-1 flex-1">
                                          <span className="text-xs truncate">
                                            {String(value)}
                                          </span>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            className="h-5 w-5 opacity-0 group-hover:opacity-100"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              startEditing(row.rowNumber, key, String(value));
                                            }}
                                          >
                                            <Edit3 className="w-2.5 h-2.5" />
                                          </Button>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </TableCell>
                            </TableRow>
                          </CollapsibleContent>
                        </>
                      </Collapsible>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>

              {preview.rows.length > 100 && (
                <p className="text-xs text-muted-foreground text-center mt-2">
                  Showing first 100 of {preview.rows.length} rows
                </p>
              )}

              <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
                <Button 
                  variant="ghost" 
                  onClick={() => setCurrentStep(2)} 
                  data-testid="button-back-to-mapping"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
                <Button
                  onClick={handleExecuteImport}
                  disabled={isLoading || preview.summary.valid + preview.summary.matched === 0}
                  data-testid="button-execute-import"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : null}
                  Import {preview.summary.valid + (duplicateAction === "update" ? preview.summary.matched : 0)} Records
                </Button>
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="p-6" data-testid="card-result-step">
              {executeMutation.isPending ? (
                <div className="flex flex-col items-center justify-center py-16" data-testid="card-importing">
                  <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
                  <h3 className="font-medium text-lg mb-1">Importing data...</h3>
                  <p className="text-sm text-muted-foreground">
                    This may take a moment
                  </p>
                </div>
              ) : importResult ? (
                <div className="text-center py-8">
                  {importResult.success && importResult.created > 0 ? (
                    <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                    </div>
                  ) : importResult.skipped > 0 && importResult.created === 0 ? (
                    <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
                      <AlertCircle className="w-7 h-7 text-amber-500" />
                    </div>
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                      <XCircle className="w-7 h-7 text-red-500" />
                    </div>
                  )}

                  <h3 className="font-semibold text-xl mb-2">
                    {importResult.success && importResult.created > 0 
                      ? "Import Complete" 
                      : importResult.skipped > 0 
                        ? "No New Records" 
                        : "Import Failed"
                    }
                  </h3>
                  
                  <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
                    {importResult.message || (
                      importResult.created > 0 
                        ? `Successfully imported ${importResult.created + importResult.updated} records`
                        : importResult.skipped > 0
                          ? `All ${importResult.skipped} records already exist in the system`
                          : "No records were imported"
                    )}
                  </p>

                  <div className="flex justify-center gap-3 mb-6" data-testid="result-summary">
                    <div className="px-4 py-2 rounded-lg bg-emerald-500/10 text-center">
                      <div className="text-lg font-semibold text-emerald-500" data-testid="text-created-count">
                        {importResult.created}
                      </div>
                      <div className="text-xs text-muted-foreground">Created</div>
                    </div>
                    <div className="px-4 py-2 rounded-lg bg-blue-500/10 text-center">
                      <div className="text-lg font-semibold text-blue-500" data-testid="text-updated-count">
                        {importResult.updated}
                      </div>
                      <div className="text-xs text-muted-foreground">Updated</div>
                    </div>
                    <div className="px-4 py-2 rounded-lg bg-muted text-center">
                      <div className="text-lg font-semibold text-muted-foreground" data-testid="text-skipped-count">
                        {importResult.skipped}
                      </div>
                      <div className="text-xs text-muted-foreground">Skipped</div>
                    </div>
                  </div>

                  {importResult.errors.length > 0 && (
                    <div className="text-left max-w-md mx-auto mb-6" data-testid="result-errors">
                      <Collapsible>
                        <CollapsibleTrigger className="flex items-center gap-2 text-sm text-red-500 hover:text-red-400 transition-colors">
                          <XCircle className="w-4 h-4" />
                          {importResult.errors.length} error(s)
                          <ChevronDown className="w-4 h-4" />
                        </CollapsibleTrigger>
                        <CollapsibleContent className="mt-2">
                          <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 max-h-32 overflow-auto">
                            {importResult.errors.map((error, i) => (
                              <p key={i} className="text-xs text-red-400 py-0.5" data-testid={`text-error-${i}`}>
                                Row {error.row}: {error.message}
                              </p>
                            ))}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    </div>
                  )}

                  <Button onClick={onClose} data-testid="button-close-wizard">
                    Done
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
