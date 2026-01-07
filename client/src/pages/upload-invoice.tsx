import { useState, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, ArrowRight, ArrowLeft, X } from "lucide-react";
import { Link } from "wouter";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type UploadStatus = "idle" | "uploading" | "processing" | "success" | "error";

interface UploadResult {
  success: boolean;
  emailId?: number;
  error?: string;
  vendorName?: string;
  invoiceNumber?: string;
  total?: number;
}

export default function UploadInvoicePage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback((file: File) => {
    if (file.type !== 'application/pdf') {
      toast({
        title: "Invalid file type",
        description: "Please select a PDF file.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 20MB.",
        variant: "destructive",
      });
      return;
    }
    setSelectedFile(file);
    setStatus("idle");
    setResult(null);
  }, [toast]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleRemoveFile = useCallback(() => {
    setSelectedFile(null);
    setStatus("idle");
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleUpload = useCallback(async () => {
    if (!selectedFile) {
      toast({
        title: "No file selected",
        description: "Please select a PDF file to upload.",
        variant: "destructive",
      });
      return;
    }

    setStatus("uploading");
    setProgress(10);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      setProgress(30);
      setStatus("processing");

      const response = await fetch("/api/invoices/upload", {
        method: "POST",
        body: formData,
      });

      setProgress(80);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Upload failed");
      }

      const data = await response.json();
      setProgress(100);
      setStatus("success");
      setResult({
        success: true,
        emailId: data.emailId,
        vendorName: data.vendorName,
        invoiceNumber: data.invoiceNumber,
        total: data.total,
      });

      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });

      toast({
        title: "Invoice uploaded successfully",
        description: "The invoice has been processed and added to the review queue.",
      });
    } catch (error) {
      setStatus("error");
      const errorMessage = error instanceof Error ? error.message : "Failed to upload invoice";
      setResult({
        success: false,
        error: errorMessage,
      });

      toast({
        title: "Upload failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  }, [selectedFile, toast]);

  const handleReset = useCallback(() => {
    setSelectedFile(null);
    setStatus("idle");
    setProgress(0);
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleViewInvoice = useCallback(() => {
    if (result?.emailId) {
      setLocation("/review");
    }
  }, [result, setLocation]);

  return (
    <div className="container max-w-4xl mx-auto px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/financial">
          <Button variant="ghost" size="icon" data-testid="button-back-to-financial">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="heading-upload-invoice">
            Receipts
          </h1>
          <p className="text-muted-foreground">
            Manually upload invoices that weren't received via email. The invoice will be processed by AI and added to the review queue.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Upload PDF Invoice
          </CardTitle>
          <CardDescription>
            Drag and drop a PDF file or click to browse. Maximum file size: 20MB.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {status === "idle" && !selectedFile && (
            <div
              className={cn(
                "relative border-2 border-dashed rounded-md p-12 text-center transition-colors cursor-pointer",
                isDragging 
                  ? "border-primary bg-primary/5" 
                  : "border-muted-foreground/25 hover:border-primary/50"
              )}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              data-testid="dropzone-upload"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleInputChange}
                data-testid="input-file"
              />
              <div className="flex flex-col items-center gap-4">
                <div className={cn(
                  "p-4 rounded-full",
                  isDragging ? "bg-primary/10" : "bg-muted"
                )}>
                  <Upload className={cn(
                    "h-8 w-8",
                    isDragging ? "text-primary" : "text-muted-foreground"
                  )} />
                </div>
                <div>
                  <p className="font-medium text-lg">
                    {isDragging ? "Drop your PDF here" : "Drag & drop your PDF invoice here"}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    or click to browse files
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  PDF files only, up to 20MB
                </p>
              </div>
            </div>
          )}

          {selectedFile && status === "idle" && (
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-md">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium" data-testid="text-selected-filename">{selectedFile.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={handleRemoveFile} data-testid="button-remove-file">
                  <X className="h-4 w-4" />
                </Button>
                <Button onClick={handleUpload} data-testid="button-upload-invoice">
                  <Upload className="h-4 w-4 mr-2" />
                  Process Invoice
                </Button>
              </div>
            </div>
          )}

          {(status === "uploading" || status === "processing") && (
            <div className="space-y-4 p-6 bg-muted/30 rounded-md">
              <div className="flex items-center gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <div>
                  <p className="font-medium" data-testid="text-processing-status">
                    {status === "uploading" ? "Uploading file..." : "Processing with AI..."}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {status === "uploading" 
                      ? "Uploading your invoice to storage" 
                      : "Extracting invoice details using AI"}
                  </p>
                </div>
              </div>
              <Progress value={progress} className="h-2" data-testid="progress-upload" />
            </div>
          )}

          {status === "success" && result && (
            <Alert className="border-green-500/50 bg-green-500/10">
              <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
              <AlertTitle className="text-green-600 dark:text-green-400" data-testid="text-success-title">
                Invoice Processed Successfully
              </AlertTitle>
              <AlertDescription className="space-y-3">
                <div className="grid grid-cols-2 gap-4 mt-3">
                  {result.vendorName && (
                    <div>
                      <p className="text-xs text-muted-foreground">Vendor</p>
                      <p className="font-medium" data-testid="text-result-vendor">{result.vendorName}</p>
                    </div>
                  )}
                  {result.invoiceNumber && (
                    <div>
                      <p className="text-xs text-muted-foreground">Invoice Number</p>
                      <p className="font-medium" data-testid="text-result-invoice-number">{result.invoiceNumber}</p>
                    </div>
                  )}
                  {result.total !== undefined && result.total !== null && (
                    <div>
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="font-medium font-mono" data-testid="text-result-total">
                        ${result.total.toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 pt-2">
                  <Button onClick={handleViewInvoice} data-testid="button-view-invoice">
                    View in Review Queue
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                  <Button variant="outline" onClick={handleReset} data-testid="button-upload-another">
                    Upload Another
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {status === "error" && result && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle data-testid="text-error-title">Upload Failed</AlertTitle>
              <AlertDescription className="space-y-3">
                <p data-testid="text-error-message">{result.error}</p>
                <Button variant="outline" onClick={handleReset} data-testid="button-try-again">
                  Try Again
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Supported File Types</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">PDF</Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-3">
            Upload invoices in PDF format. The AI will extract vendor information, line items, totals, and match to existing jobs when possible.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
