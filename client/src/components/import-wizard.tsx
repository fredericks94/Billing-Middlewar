import { useState, useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Upload, FileSpreadsheet, Wand2, Eye, CheckCircle, AlertTriangle, XCircle, ChevronRight, ChevronLeft, X, Loader2, Building2 } from "lucide-react";
import type { Builder } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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

export interface ImportWizardProps {
  entityType: "jobs" | "customers" | "vendors" | "employees" | "timesheets";
  onClose: () => void;
  onSuccess: () => void;
}

interface ColumnMapping {
  sourceColumn: string;
  targetField: string | null;
  confidence: number;
  sampleValues: string[];
}

interface ImportAnalysis {
  id: number;
  columns: ColumnMapping[];
  totalRows: number;
  availableFields: { value: string; label: string }[];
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
};

const STEPS = [
  { id: 1, name: "Upload", icon: Upload },
  { id: 2, name: "Map Columns", icon: Wand2 },
  { id: 3, name: "Preview", icon: Eye },
  { id: 4, name: "Import", icon: CheckCircle },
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

  // Fetch builders when importing jobs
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
      toast({ title: "File uploaded successfully" });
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
      const response = await apiRequest("POST", `/api/imports/${importId}/execute`);
      return response.json();
    },
    onSuccess: (data: ImportResult) => {
      setImportResult(data);
      setCurrentStep(4);
      if (data.success && data.created > 0) {
        toast({ title: "Import completed", description: data.message || `${data.created} record(s) created` });
        onSuccess();
      } else if (data.skipped > 0 && data.created === 0) {
        toast({ title: "Import complete", description: data.message || "All records already exist", variant: "default" });
      } else if (!data.success) {
        toast({ title: "Import issues", description: data.message || "No records were imported", variant: "destructive" });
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

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) {
      return <Badge variant="default" className="bg-green-600" data-testid="badge-confidence-high">High</Badge>;
    } else if (confidence >= 0.5) {
      return <Badge variant="secondary" className="bg-yellow-600 text-white" data-testid="badge-confidence-medium">Medium</Badge>;
    }
    return <Badge variant="outline" data-testid="badge-confidence-low">Low</Badge>;
  };

  const getStatusBadge = (status: PreviewRow["status"]) => {
    switch (status) {
      case "valid":
        return <Badge variant="default" className="bg-green-600" data-testid="badge-status-valid"><CheckCircle className="w-3 h-3 mr-1" /> Valid</Badge>;
      case "matched":
        return <Badge variant="secondary" className="bg-yellow-600 text-white" data-testid="badge-status-matched"><AlertTriangle className="w-3 h-3 mr-1" /> Matched</Badge>;
      case "error":
        return <Badge variant="destructive" data-testid="badge-status-error"><XCircle className="w-3 h-3 mr-1" /> Error</Badge>;
    }
  };

  const isLoading = uploadMutation.isPending || analyzeMutation.isPending || updateMappingsMutation.isPending || previewMutation.isPending || executeMutation.isPending;

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-import-wizard">
        <DialogHeader>
          <DialogTitle data-testid="text-wizard-title">Import {ENTITY_LABELS[entityType]}</DialogTitle>
          <DialogDescription>
            Upload a CSV file to import {ENTITY_LABELS[entityType].toLowerCase()} data
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between mb-6 gap-2" data-testid="wizard-steps">
          {STEPS.map((step, index) => (
            <div key={step.id} className="flex items-center flex-1">
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-md flex-1 ${
                  currentStep === step.id
                    ? "bg-primary text-primary-foreground"
                    : currentStep > step.id
                    ? "bg-green-600/20 text-green-600"
                    : "bg-muted text-muted-foreground"
                }`}
                data-testid={`step-indicator-${step.id}`}
              >
                <step.icon className="w-4 h-4" />
                <span className="text-sm font-medium hidden sm:inline">{step.name}</span>
              </div>
              {index < STEPS.length - 1 && (
                <ChevronRight className="w-4 h-4 mx-1 text-muted-foreground" />
              )}
            </div>
          ))}
        </div>

        {currentStep === 1 && (
          <Card data-testid="card-upload-step">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5" />
                Upload CSV File
              </CardTitle>
              <CardDescription>
                Drag and drop your CSV file or click to browse
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {entityType === "jobs" && (
                <div className="space-y-2" data-testid="builder-selection">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    Assign Builder (Optional)
                  </label>
                  <Select
                    value={selectedBuilderId}
                    onValueChange={setSelectedBuilderId}
                    data-testid="select-builder"
                  >
                    <SelectTrigger className="w-full" data-testid="trigger-builder">
                      <SelectValue placeholder="Select a builder for imported jobs..." />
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
                  <p className="text-xs text-muted-foreground">
                    All imported jobs will be assigned to this builder
                  </p>
                </div>
              )}
              {isLoading ? (
                <div className="space-y-6 py-8" data-testid="upload-loading">
                  <div className="flex flex-col items-center justify-center gap-4">
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                        {uploadMutation.isPending ? (
                          <Upload className="w-8 h-8 text-primary animate-pulse" />
                        ) : (
                          <Wand2 className="w-8 h-8 text-primary animate-pulse" />
                        )}
                      </div>
                      <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-background border-2 border-primary flex items-center justify-center">
                        <Loader2 className="w-3 h-3 text-primary animate-spin" />
                      </div>
                    </div>
                    <div className="text-center">
                      <h3 className="font-semibold text-lg">
                        {uploadMutation.isPending ? "Uploading File..." : "AI is Analyzing Your Data"}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {uploadMutation.isPending 
                          ? "Please wait while we process your CSV file" 
                          : "The AI is reading your columns and sample values to suggest the best field mappings"}
                      </p>
                    </div>
                    <Progress value={uploadMutation.isPending ? 30 : 60} className="w-48 h-2" />
                  </div>
                </div>
              ) : (
                <div
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors cursor-pointer ${
                    dragActive
                      ? "border-primary bg-primary/5"
                      : "border-muted-foreground/25 hover:border-primary/50"
                  }`}
                  data-testid="dropzone"
                >
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    className="hidden"
                    id="file-upload"
                    data-testid="input-file"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-lg font-medium mb-2">
                      {file ? file.name : "Drop your CSV file here"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      or click to browse
                    </p>
                  </label>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {currentStep === 2 && analysis && (
          <Card data-testid="card-mapping-step">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wand2 className="w-5 h-5" />
                AI Column Mapping
              </CardTitle>
              <CardDescription>
                Review and adjust the AI-suggested column mappings ({analysis.totalRows} rows detected)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-4" data-testid="mapping-loading">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  <Table data-testid="table-mappings">
                    <TableHeader>
                      <TableRow>
                        <TableHead>CSV Column</TableHead>
                        <TableHead>Sample Values</TableHead>
                        <TableHead>Confidence</TableHead>
                        <TableHead>Map To Field</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {mappings.map((mapping) => (
                        <TableRow key={mapping.sourceColumn} data-testid={`row-mapping-${mapping.sourceColumn}`}>
                          <TableCell className="font-medium">{mapping.sourceColumn}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {mapping.sampleValues.slice(0, 3).map((value, i) => (
                                <Badge key={i} variant="outline" className="text-xs">
                                  {value.length > 20 ? value.substring(0, 20) + "..." : value}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>{getConfidenceBadge(mapping.confidence)}</TableCell>
                          <TableCell>
                            <Select
                              value={mapping.targetField || "skip"}
                              onValueChange={(value) => handleMappingChange(mapping.sourceColumn, value)}
                              data-testid={`select-mapping-${mapping.sourceColumn}`}
                            >
                              <SelectTrigger className="w-48" data-testid={`trigger-mapping-${mapping.sourceColumn}`}>
                                <SelectValue placeholder="Select field" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="skip">Skip this column</SelectItem>
                                {analysis.availableFields.map((field) => (
                                  <SelectItem key={field.value} value={field.value}>
                                    {field.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  <div className="flex justify-between pt-4 gap-2">
                    <Button variant="outline" onClick={() => setCurrentStep(1)} data-testid="button-back-to-upload">
                      <ChevronLeft className="w-4 h-4 mr-2" />
                      Back
                    </Button>
                    <Button onClick={handleProceedToPreview} disabled={isLoading} data-testid="button-proceed-preview">
                      {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Preview Import
                      <ChevronRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {currentStep === 3 && preview && (
          <Card data-testid="card-preview-step">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="w-5 h-5" />
                Preview Import Data
              </CardTitle>
              <CardDescription>
                Review the data before importing
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4 mb-6" data-testid="preview-summary">
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold" data-testid="text-total-count">{preview.summary.total}</div>
                    <div className="text-sm text-muted-foreground">Total Rows</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-green-600" data-testid="text-valid-count">{preview.summary.valid}</div>
                    <div className="text-sm text-muted-foreground">Will Create</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-yellow-600" data-testid="text-matched-count">{preview.summary.matched}</div>
                    <div className="text-sm text-muted-foreground">Will Update</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-red-600" data-testid="text-error-count">{preview.summary.errors}</div>
                    <div className="text-sm text-muted-foreground">Errors</div>
                  </CardContent>
                </Card>
              </div>

              <div className="max-h-80 overflow-auto">
                <Table data-testid="table-preview">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Row</TableHead>
                      <TableHead className="w-24">Status</TableHead>
                      <TableHead>Data Preview</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.slice(0, 50).map((row) => (
                      <TableRow key={row.rowNumber} data-testid={`row-preview-${row.rowNumber}`}>
                        <TableCell>{row.rowNumber}</TableCell>
                        <TableCell>{getStatusBadge(row.status)}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(row.data).slice(0, 3).map(([key, value]) => (
                              <Badge key={key} variant="outline" className="text-xs">
                                {key}: {String(value).substring(0, 15)}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          {row.status === "error" && row.errors && (
                            <div className="text-sm text-red-600">
                              {row.errors.join(", ")}
                            </div>
                          )}
                          {row.status === "matched" && row.matchedRecord && (
                            <div className="text-sm text-yellow-600">
                              Matches: {row.matchedRecord.name}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {preview.rows.length > 50 && (
                  <div className="text-center py-2 text-sm text-muted-foreground">
                    Showing first 50 of {preview.rows.length} rows
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-4 gap-2">
                <Button variant="outline" onClick={() => setCurrentStep(2)} data-testid="button-back-to-mapping">
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button
                  onClick={handleExecuteImport}
                  disabled={isLoading || preview.summary.errors === preview.summary.total}
                  data-testid="button-execute-import"
                >
                  {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Import {preview.summary.valid + preview.summary.matched} Records
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {currentStep === 4 && importResult && (
          <Card data-testid="card-result-step">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {importResult.success ? (
                  <CheckCircle className="w-5 h-5 text-green-600" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600" />
                )}
                Import {importResult.success ? "Complete" : "Failed"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="grid grid-cols-3 gap-4" data-testid="result-summary">
                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-2xl font-bold text-green-600" data-testid="text-created-count">
                        {importResult.created}
                      </div>
                      <div className="text-sm text-muted-foreground">Created</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-2xl font-bold text-blue-600" data-testid="text-updated-count">
                        {importResult.updated}
                      </div>
                      <div className="text-sm text-muted-foreground">Updated</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-2xl font-bold text-muted-foreground" data-testid="text-skipped-count">
                        {importResult.skipped}
                      </div>
                      <div className="text-sm text-muted-foreground">Skipped</div>
                    </CardContent>
                  </Card>
                </div>

                {importResult.errors.length > 0 && (
                  <div className="space-y-2" data-testid="result-errors">
                    <h4 className="font-medium text-red-600">Errors ({importResult.errors.length})</h4>
                    <div className="max-h-40 overflow-auto bg-red-50 dark:bg-red-950/20 rounded-md p-3">
                      {importResult.errors.map((error, i) => (
                        <div key={i} className="text-sm text-red-600 py-1" data-testid={`text-error-${i}`}>
                          Row {error.row}: {error.message}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {importResult.success && importResult.created > 0 && (
                  <div className="flex items-center justify-center py-4">
                    <div className="text-center">
                      <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
                      <p className="text-lg font-medium">Import completed successfully!</p>
                      <p className="text-sm text-muted-foreground">
                        {importResult.message || `${importResult.created + importResult.updated} records processed`}
                      </p>
                    </div>
                  </div>
                )}

                {importResult.created === 0 && importResult.skipped > 0 && (
                  <div className="flex items-center justify-center py-4">
                    <div className="text-center">
                      <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto mb-4" />
                      <p className="text-lg font-medium">No new records imported</p>
                      <p className="text-sm text-muted-foreground">
                        {importResult.message || `All ${importResult.skipped} record(s) already exist in the system`}
                      </p>
                    </div>
                  </div>
                )}

                {importResult.created === 0 && importResult.skipped === 0 && importResult.errors.length === 0 && (
                  <div className="flex items-center justify-center py-4">
                    <div className="text-center">
                      <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                      <p className="text-lg font-medium">No records to import</p>
                      <p className="text-sm text-muted-foreground">
                        {importResult.message || "The file may be empty or all rows had validation errors"}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-4">
                  <Button onClick={onClose} data-testid="button-close-wizard">
                    <X className="w-4 h-4 mr-2" />
                    Close
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {currentStep === 4 && executeMutation.isPending && (
          <Card data-testid="card-importing">
            <CardContent className="py-12">
              <div className="text-center space-y-4">
                <Loader2 className="w-12 h-12 animate-spin mx-auto text-primary" />
                <div>
                  <h3 className="text-lg font-medium">Importing Data...</h3>
                  <p className="text-sm text-muted-foreground">
                    Please wait while we process your data
                  </p>
                </div>
                <Progress value={undefined} className="w-64 mx-auto" />
              </div>
            </CardContent>
          </Card>
        )}
      </DialogContent>
    </Dialog>
  );
}
